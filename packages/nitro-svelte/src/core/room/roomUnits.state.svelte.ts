import type { RoomObjectUserType } from '@nitrodevco/nitro-api';
import type { AvatarGenderType } from '@nitrodevco/nitro-api';

import { roomScope } from '#base/lib/Scope';

/** Who an avatar, bot or pet is — the part of a unit the renderer never keeps. */
export type RoomUnit = {
    readonly objectId: number;
    readonly webId: number;
    readonly name: string;
    readonly motto: string;
    readonly figure: string;
    readonly gender: AvatarGenderType;
    readonly userType: RoomObjectUserType;
};

/*
 * Unit identity for the room: the renderer is told a unit's figure and nothing else
 * (`addUser()` takes no name), so anything that prints one gets it from the wire.
 * Filled only by handlers/roomUsers.handler — a second listener on UsersMessage would
 * be a second source of truth waiting to drift.
 */
export class RoomUnitsState {
    /** which unit is the player's own — packets about "you" carry no objectId */
    ownObjectId: number | undefined = $state(undefined);

    /* raw + replaced wholesale (rule 7): turns over on packet boundaries, never per frame */
    private units: Record<number, RoomUnit> = $state.raw({});

    constructor() {
        roomScope.onReset(() => this.reset());
    }

    unit(objectId: number): RoomUnit | undefined {
        return this.units[objectId];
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

    /** Figure/motto change for a unit already in the room. */
    changeUnit(objectId: number, figure: string, gender: string, motto: string): void {
        const previous = this.units[objectId];

        if (!previous) return;

        this.units = {
            ...this.units,
            [objectId]: { ...previous, figure, motto, gender: (gender as AvatarGenderType) || previous.gender },
        };
    }

    removeUnit(objectId: number): void {
        if (this.ownObjectId === objectId) this.ownObjectId = undefined;

        if (!this.units[objectId]) return;

        const next = { ...this.units };

        delete next[objectId];

        this.units = next;
    }

    reset(): void {
        this.units = {};
        this.ownObjectId = undefined;
    }
}

export const roomUnits = new RoomUnitsState();
