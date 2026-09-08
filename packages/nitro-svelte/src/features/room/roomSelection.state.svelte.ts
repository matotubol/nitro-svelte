import type { RoomObjectHandle, RoomStage } from '@nitrodevco/nitro-renderer';
import type { RoomObjectUserType } from '@nitrodevco/nitro-api';
import {
    RoomObjectCategoryEnum,
    RoomObjectUserTypeUtils,
    RoomObjectVariableEnum,
    SecurityLevelEnum,
} from '@nitrodevco/nitro-api';
import {
    ObjectAvatarSelectedMessage,
    ObjectSelectedMessage,
    ObjectVisibilityUpdateMessage,
    RoomSpecialIds,
} from '@nitrodevco/nitro-renderer';

import { user } from '#base/features/user/api';
import { roomScope } from '#base/runtime/session/scopes';

/**
 * Everything a widget may ask about the selection, in one object. Deliberately app-local
 * rather than an engine interface: `type` and `userType` are captured at selection time
 * so a widget never has to hold a handle, which would die with its object.
 */
export type RoomSelection = {
    readonly objectId: number;
    readonly category: RoomObjectCategoryEnum;
    /** engine object type — a furni class name, or 'user' | 'bot' | 'rentable_bot' | 'pet' */
    readonly type: string;
    /** set for the avatar family, undefined for furniture */
    readonly userType: RoomObjectUserType | undefined;
};

const NO_ARROW = -1;
const DESELECTED = { objectId: -1, category: RoomObjectCategoryEnum.Minimum } as const;

/*
 * Room selection. The engine side (highlight + selection arrow) and the widget side (one
 * snapshot) move together in every method, so a caller cannot do half of a selection.
 * Handles are never stored: `stage.objects.get()` on every use.
 */
export class RoomSelectionState {
    /** the whole of "what is selected" — a frozen snapshot, replaced wholesale */
    selected: RoomSelection | undefined = $state.raw(undefined);

    /*
     * Deliberately not reactive: no widget renders from either, and the operation gate
     * flips on every build-mode drag — as $state it would invalidate at pointer rate.
     */
    private arrowTarget = NO_ARROW;
    private operationActive = false;

    constructor() {
        roomScope.onReset(() => this.reset());
    }

    /**
     * Held while a build move or placement is in flight. The click that commits an
     * operation lands on the room background, and without the gate it would also read as
     * "clicked away" and drop the selection it just placed.
     */
    get isOperationActive(): boolean {
        return this.operationActive;
    }

    setOperationActive(active: boolean): void {
        this.operationActive = active;
    }

    /** `category` is widened to `number` so raw bus payloads can be passed straight in. */
    isSelected(objectId: number, category: number): boolean {
        return (
            this.selected?.objectId === objectId && this.selected?.category === category
        );
    }

    /** Engine messages, snapshot and bus announcement in one call. */
    select(stage: RoomStage, objectId: number, category: RoomObjectCategoryEnum): void {
        if (
            category !== RoomObjectCategoryEnum.Floor &&
            category !== RoomObjectCategoryEnum.Wall &&
            category !== RoomObjectCategoryEnum.Unit
        )
            return;

        const handle = stage.objects.get(category, objectId);

        if (!handle) return;

        const isUnit = category === RoomObjectCategoryEnum.Unit;
        const previous = this.selected;

        // the outgoing selection goes first, so re-selecting the same object can
        // never leave the previous highlight lit
        this.unhighlight(stage, previous);
        this.pointArrowAt(stage, isUnit ? objectId : NO_ARROW);

        if (!isUnit) handle.apply(new ObjectSelectedMessage(true));

        /*
         * furniture_selection_disabled is the engine's "highlight me, but open nothing"
         * flag (gates, teleports mid-animation). What it suppresses is the *widget*
         * selection, and our widgets read the snapshot — so the snapshot has to say no.
         */
        if (this.isSelectionDisabled(handle)) {
            if (previous) {
                this.selected = undefined;

                stage.events.emit('object-deselected', DESELECTED);
            }

            return;
        }

        this.selected = {
            objectId,
            category,
            type: handle.type,
            userType: RoomObjectUserTypeUtils.getAvatarType(handle.type),
        };

        stage.events.emit('object-selected', { objectId, category });
    }

    /** Drop the selection: un-highlight, hide the arrow, clear the snapshot. */
    deselect(stage: RoomStage): void {
        const previous = this.selected;

        this.unhighlight(stage, previous);
        this.pointArrowAt(stage, NO_ARROW);

        // widgets are snapshot-driven, so an event that changes nothing is pure noise
        if (!previous) return;

        this.selected = undefined;

        stage.events.emit('object-deselected', DESELECTED);
    }

    reset(): void {
        // the stage is being disposed with the room; only the snapshot outlives it
        this.selected = undefined;
        this.arrowTarget = NO_ARROW;
        this.operationActive = false;
    }

    private isSelectionDisabled(handle: RoomObjectHandle): boolean {
        if (user.securityLevel >= SecurityLevelEnum.Moderator) return false;

        return (
            handle.getModelValue<number>(
                RoomObjectVariableEnum.FurnitureSelectionDisabled,
            ) === 1
        );
    }

    /** Un-highlights the outgoing furni selection. Avatars are the arrow's job. */
    private unhighlight(stage: RoomStage, previous: RoomSelection | undefined): void {
        if (!previous || previous.category === RoomObjectCategoryEnum.Unit) return;

        stage.objects
            .get(previous.category, previous.objectId)
            ?.apply(new ObjectSelectedMessage(false));
    }

    /** `NO_ARROW` clears. The avatar highlight and the arrow always move as one. */
    private pointArrowAt(stage: RoomStage, objectId: number): void {
        if (this.arrowTarget === objectId) return;

        if (this.arrowTarget > 0)
            stage.objects
                .get(RoomObjectCategoryEnum.Unit, this.arrowTarget)
                ?.apply(new ObjectAvatarSelectedMessage(false));

        const next =
            objectId > 0
                ? stage.objects.get(RoomObjectCategoryEnum.Unit, objectId)
                : undefined;

        next?.apply(new ObjectAvatarSelectedMessage(true));

        this.arrowTarget = next ? objectId : NO_ARROW;

        // known gap: legacy also hid the arrow during a minigame, which nothing reports here
        stage.objects
            .get(RoomObjectCategoryEnum.Cursor, RoomSpecialIds.ARROW)
            ?.apply(
                new ObjectVisibilityUpdateMessage(
                    this.arrowTarget > 0
                        ? ObjectVisibilityUpdateMessage.ENABLED
                        : ObjectVisibilityUpdateMessage.DISABLED,
                ),
            );
    }
}

export const roomSelection = new RoomSelectionState();
