import type {
    IObjectData,
    IVector3D,
    RoomObjectCategoryEnum,
    RoomObjectMouseEvent,
} from '@nitrodevco/nitro-api';
import {
    RoomControllerLevelEnum,
    RoomObjectOperationType,
    RoomObjectUserType,
    SecurityLevelEnum,
} from '@nitrodevco/nitro-api';
import {
    MoveObjectComposer,
    MoveWallItemComposer,
    PickupObjectComposer,
    PlaceObjectComposer,
    PlaceBotComposer,
    PlacePetComposer,
} from '@nitrodevco/nitro-packets';
import type { SnapshotImage, SnapshotRequest } from '@nitrodevco/nitro-renderer';
import { GetNitroStage } from '@nitrodevco/nitro-renderer';

import { socket } from '#base/runtime/net/socket.svelte';
import { user } from '#base/features/user/api';
import { roomScope } from '#base/runtime/session/scopes';

import { room } from './room.state.svelte';

/*
 * Build mode's reactive surface and its protocol boundary. The behaviour lives in
 * policy/roomBuild.policy.ts, which installs a RoomBuildSession here for the length of
 * one room visit; this module is the only build file that knows a composer exists.
 *
 * The session is a plain field, not $state: nothing renders from it, and a reactive
 * proxy around an object holding the RoomStage would be a trap.
 */

/** An in-flight build gesture. Frozen and swapped wholesale — never mutated. */
export type BuildOperation = {
    /** MOVE drags an object already in the room; PLACE drops a new one in */
    readonly kind:
        RoomObjectOperationType.OBJECT_MOVE | RoomObjectOperationType.OBJECT_PLACE;
    readonly objectId: number;
    readonly category: RoomObjectCategoryEnum;
    readonly typeId: number;
    /** where the object stood before the gesture; the abort path restores these */
    readonly location: IVector3D;
    readonly direction: IVector3D;
    readonly instanceData: string;
    readonly stuffData: IObjectData | undefined;
    readonly state: number;
    readonly animFrame: number;
    readonly posture: string;
    /** a catalog purchase is already committed server-side; the drop must not re-send */
    readonly fromCatalog: boolean;
};

/** What arming a placement needs; the inventory/catalog features fill this in. */
export type BuildInsert = {
    objectId: number;
    category: RoomObjectCategoryEnum;
    typeId: number;
    instanceData?: string;
    stuffData?: IObjectData;
    state?: number;
    animFrame?: number;
    posture?: string;
    fromCatalog?: boolean;
};

/*
 * The policy's half of the contract. policy/roomPointer.policy.ts drives build mode
 * entirely through this surface, so it never imports the build policy and the two files
 * stay independently ownable.
 */
export type RoomBuildSession = {
    canManipulate(objectId: number, category: RoomObjectCategoryEnum): boolean;
    canPlace(): boolean;
    beginMove(objectId: number, category: RoomObjectCategoryEnum): boolean;
    beginInsert(insert: BuildInsert): boolean;
    /** pointer moved over the room while a move is in flight */
    dragTo(event: RoomObjectMouseEvent): void;
    /** pointer moved over the room while a placement is armed */
    previewPlace(event: RoomObjectMouseEvent): void;
    /** click on the room ends a move where the ghost currently sits */
    commitMove(): void;
    commitPlace(isTileEvent: boolean, isWallEvent: boolean): void;
    /** click landed on a user rather than the floor (gift/trade drops) */
    placeOnUser(objectId: number, category: RoomObjectCategoryEnum): void;
    rotate(objectId: number, category: RoomObjectCategoryEnum, forward: boolean): void;
    requestPickup(objectId: number, category: RoomObjectCategoryEnum): void;
    /** drop the gesture and put the object back the way it was */
    cancel(): void;
};

export class RoomBuildState {
    /** build mode: a press drags furniture instead of starting a camera pan */
    isDecorating = $state(false);

    /** mirror of the session's in-flight gesture; the session is the only writer */
    operation: BuildOperation | undefined = $state.raw(undefined);

    /** the ghost icon that trails the cursor while a drop is invalid */
    moverIcon: SnapshotImage | undefined = $state.raw(undefined);
    isMoverIconVisible = $state(false);

    private session: RoomBuildSession | undefined;
    /** last facing a floor item of this type was dropped with (run placement) */
    private repeated: { typeId: number; direction: number } | undefined;
    /** a slow snapshot must never clobber a newer prepare or a clear */
    private iconToken = 0;

    readonly isActive: boolean = $derived(this.operation !== undefined);

    readonly canDecorate: boolean = $derived(
        !room.isSpectator &&
            (room.isOwner ||
                room.controllerLevel >= RoomControllerLevelEnum.Guest ||
                user.securityLevel >= SecurityLevelEnum.Moderator),
    );

    constructor() {
        roomScope.onReset(() => this.reset());
    }

    // ---- the pointer policy's entry points ----

    /** OBJECT_UNDEFINED means "not building" — the branch that walks and selects. */
    get operationType(): RoomObjectOperationType {
        return this.operation?.kind ?? RoomObjectOperationType.OBJECT_UNDEFINED;
    }

    canManipulate(objectId: number, category: RoomObjectCategoryEnum): boolean {
        return this.session?.canManipulate(objectId, category) ?? false;
    }

    canPlace(): boolean {
        return this.session?.canPlace() ?? false;
    }

    beginMove(objectId: number, category: RoomObjectCategoryEnum): boolean {
        return this.session?.beginMove(objectId, category) ?? false;
    }

    beginInsert(insert: BuildInsert): boolean {
        return this.session?.beginInsert(insert) ?? false;
    }

    dragTo(event: RoomObjectMouseEvent): void {
        this.session?.dragTo(event);
    }

    previewPlace(event: RoomObjectMouseEvent): void {
        this.session?.previewPlace(event);
    }

    commitMove(): void {
        this.session?.commitMove();
    }

    commitPlace(isTileEvent: boolean, isWallEvent: boolean): void {
        this.session?.commitPlace(isTileEvent, isWallEvent);
    }

    placeOnUser(objectId: number, category: RoomObjectCategoryEnum): void {
        this.session?.placeOnUser(objectId, category);
    }

    rotate(objectId: number, category: RoomObjectCategoryEnum, forward: boolean): void {
        this.session?.rotate(objectId, category, forward);
    }

    requestPickup(objectId: number, category: RoomObjectCategoryEnum): void {
        this.session?.requestPickup(objectId, category);
    }

    cancel(): void {
        this.session?.cancel();
    }

    setDecorating(flag: boolean): void {
        this.isDecorating = flag;

        // leaving build mode must not strand a half-finished drag on the floor
        if (!flag) this.cancel();
    }

    // ---- session install / release (policy/roomBuild.policy.ts only) ----

    attach(session: RoomBuildSession): void {
        this.session = session;
    }

    /** Ignores a stale detach so a late room teardown cannot unhook the next room. */
    detach(session: RoomBuildSession): void {
        if (this.session === session) this.session = undefined;
    }

    setOperation(operation: BuildOperation | undefined): void {
        this.operation = operation;
    }

    // ---- repeated placement ----

    rememberFacing(typeId: number, direction: number): void {
        this.repeated = { typeId, direction };
    }

    /** The facing a fresh copy of `typeId` should inherit, if there is one. */
    inheritedFacing(typeId: number): number | undefined {
        const remembered = this.repeated;

        if (!remembered || remembered.typeId !== typeId || remembered.direction < 0)
            return undefined;

        return remembered.direction;
    }

    forgetFacing(): void {
        this.repeated = undefined;
    }

    // ---- mover icon ----

    /** The token makes a snapshot that lands after a newer prepare (or a clear) a no-op. */
    async prepareIcon(request: SnapshotRequest): Promise<void> {
        const token = ++this.iconToken;

        this.isMoverIconVisible = false;

        const image = await GetNitroStage().snapshots.renderObjectImageUrl(request);

        if (!image || token !== this.iconToken) return;

        this.moverIcon = image;
    }

    setIconVisible(visible: boolean): void {
        this.isMoverIconVisible = visible;
    }

    clearIcon(): void {
        this.iconToken++;

        this.moverIcon = undefined;
        this.isMoverIconVisible = false;
    }

    // ---- actions: the only place build composers are sent ----

    moveFloorItem(objectId: number, x: number, y: number, rotation: number): void {
        socket.send(new MoveObjectComposer({ objectId, x, y, rotation }));
    }

    moveWallItem(objectId: number, wallPosition: string): void {
        socket.send(new MoveWallItemComposer({ objectId, wallPosition }));
    }

    pickUp(objectId: number, category: RoomObjectCategoryEnum): void {
        socket.send(new PickupObjectComposer({ category, objectId, confirm: false }));
    }

    placeUnit(type: RoomObjectUserType, id: number, x: number, y: number): void {
        if (type === RoomObjectUserType.Pet)
            socket.send(new PlacePetComposer({ petId: id, x, y }));
        if (type === RoomObjectUserType.RentableBot)
            socket.send(new PlaceBotComposer({ botId: id, x, y }));
    }

    placeItem(
        itemId: number,
        category: RoomObjectCategoryEnum,
        wallLocation: string,
        x: number,
        y: number,
        rotation: number,
    ): void {
        socket.send(
            new PlaceObjectComposer({ itemId, category, wallLocation, x, y, rotation }),
        );
    }

    reset(): void {
        // the policy's disposer restores the object; this only drops the surface
        this.operation = undefined;
        this.repeated = undefined;
        this.isDecorating = false;

        this.clearIcon();
    }
}

export const roomBuild = new RoomBuildState();
