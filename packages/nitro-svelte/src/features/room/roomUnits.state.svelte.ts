import type { RoomObjectUserType } from '@nitrodevco/nitro-api';
import type { AvatarGenderType } from '@nitrodevco/nitro-api';

import { roomScope } from '#base/runtime/session/scopes';

/** Who an avatar, bot or pet is — the part of a unit the renderer never keeps. */
export type RoomUnit = {
    readonly objectId: number;
    readonly webId: number;
    readonly name: string;
    readonly motto: string;
    readonly figure: string;
    readonly gender: AvatarGenderType;
    readonly userType: RoomObjectUserType;
    readonly achievementScore?: number;
    readonly groupId?: number;
    readonly groupName?: string;
    readonly groupStatus?: number;
    readonly ownerName?: string;
    readonly carryItem?: number;
    /** Server-requested effect; rendering may apply it after a visual delay. */
    readonly effectId?: number;
    readonly controllerLevel?: number;
};

/*
 * Unit identity for the room: the renderer is told a unit's figure and nothing else
 * (`addUser()` takes no name), so anything that prints one gets it from the wire.
 * Filled only by handlers/roomUsers.handler — a second listener on UsersMessage would
 * be a second source of truth waiting to drift.
 */
export class RoomUnitsState {
    /** Packet-boundary invalidation for ephemeral avatar model reads in controls. */
    avatarStateRevision = $state(0);

    notifyAvatarStateChanged(): void {
        this.avatarStateRevision += 1;
    }

    /** which unit is the player's own — packets about "you" carry no objectId */
    ownObjectId: number | undefined = $state(undefined);

    /* raw + replaced wholesale (rule 7): turns over on packet boundaries, never per frame */
    private units: Partial<Record<number, RoomUnit>> = $state.raw({});

    constructor() {
        roomScope.onReset(() => this.reset());
    }

    unit(objectId: number): RoomUnit | undefined {
        return this.units[objectId];
    }

    get all(): readonly RoomUnit[] {
        return Object.values(this.units).filter((unit): unit is RoomUnit => !!unit);
    }

    setOwnObjectId(objectId: number): void {
        this.ownObjectId = objectId;
    }

    addUnits(units: RoomUnit[]): void {
        if (!units.length) return;

        const next = { ...this.units };

        for (const unit of units) next[unit.objectId] = unit;

        this.units = next;
    }

    changeUnit(
        objectId: number,
        figure: string,
        gender: string,
        motto: string,
        achievementScore: number,
    ): void {
        const previous = this.units[objectId];

        if (!previous) return;

        this.units = {
            ...this.units,
            [objectId]: {
                ...previous,
                figure,
                motto,
                achievementScore,
                gender: gender ? (gender as AvatarGenderType) : previous.gender,
            },
        };
    }

    setCarryItem(objectId: number, itemType: number): void {
        const unit = this.units[objectId];
        if (unit)
            this.units = {
                ...this.units,
                [objectId]: { ...unit, carryItem: itemType },
            };
    }

    setEffect(objectId: number, effectId: number): void {
        const unit = this.units[objectId];
        if (!unit) return;
        this.units = { ...this.units, [objectId]: { ...unit, effectId } };
    }

    setControllerLevel(objectId: number, controllerLevel: number): void {
        const unit = this.units[objectId];
        if (!unit || unit.controllerLevel === controllerLevel) return;
        this.units = { ...this.units, [objectId]: { ...unit, controllerLevel } };
    }

    removeUnit(objectId: number): void {
        if (this.ownObjectId === objectId) this.ownObjectId = undefined;

        if (!this.units[objectId]) return;

        const next = { ...this.units };

        delete next[objectId];

        this.units = next;
    }

    reset(): void {
        this.avatarStateRevision = 0;
        this.units = {};
        this.ownObjectId = undefined;
    }
}

export const roomUnits = new RoomUnitsState();
