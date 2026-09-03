import type { RoomStage } from '@nitrodevco/nitro-renderer';
import {
    type RoomObjectCategoryEnum,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';

import { roomScope } from '#base/lib/Scope';

import { roomUnits } from './roomUnits.state.svelte';

/** What the room is being asked to point at. */
export type RoomPickMode = 'furni' | 'player' | 'tile';

/** One picked furni, with the live placement the editor stores as its snapshot. */
export type RoomFurniPick = {
    /** the furniture's own id, which is also its room object id */
    readonly furniId: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly rotation: number;
};

export type RoomPlayerPick = {
    /** the player's persistent id, never the room unit's object id */
    readonly playerId: number;
    readonly name: string;
    /** the unit standing in the room right now, for the badge overlay */
    readonly objectId: number;
};

export type RoomTilePick = {
    readonly x: number;
    readonly y: number;
};

/** Everything one pick run has collected; exactly one list is ever non-empty. */
export type RoomPickResult = {
    readonly mode: RoomPickMode;
    readonly furni: RoomFurniPick[];
    readonly players: RoomPlayerPick[];
    readonly tiles: RoomTilePick[];
};

/** How far a member of the current pick is faded, so the picked ones read as picked. */
const DIMMED = 0.45;
const OPAQUE = 1;

/*
 * "Point at things in the room and hand them back" â€” the editor's half of D-W18. The
 * policy (core/room/policy/roomPick.policy) turns clicks into calls here; this class owns
 * the running pick, the highlight it paints through the engine's alpha multiplier, and
 * the promise the caller is waiting on.
 *
 * No geometry: a tile arrives already resolved by the engine's tile event, and a furni's
 * placement is copied off its handle at pick time (rule 8 â€” the handle is not kept).
 */
export class RoomPickState {
    /** the mode of the running pick, or undefined while nothing is being picked */
    mode: RoomPickMode | undefined = $state.raw(undefined);
    /** what a caller may show as "pick two exits", already translated */
    prompt = $state('');

    /**
     * The member a list row is being hovered over, so its badge in the room can say which
     * one it is. Screen feedback only — it is never part of the answer.
     */
    hoveredObjectId: number | undefined = $state.raw(undefined);

    /** the running pick's members, replaced wholesale so views re-render on a toggle */
    furni: RoomFurniPick[] = $state.raw([]);
    players: RoomPlayerPick[] = $state.raw([]);
    tiles: RoomTilePick[] = $state.raw([]);

    /** resolved by commit() with the picks, or by cancel() with undefined */
    private settle: ((result: RoomPickResult | undefined) => void) | undefined;
    /** object ids this pick dimmed, so cancelling puts every one of them back */
    private dimmed: { objectId: number; category: RoomObjectCategoryEnum }[] = [];
    /** the stage the run started on; a room change cancels rather than writing to it */
    private stage: RoomStage | undefined;

    constructor() {
        roomScope.onReset(() => this.cancel());
    }

    get isPicking(): boolean {
        return this.mode !== undefined;
    }

    get count(): number {
        return this.furni.length + this.players.length + this.tiles.length;
    }

    /**
     * Starts a run and resolves when the picker commits or cancels. A second start
     * cancels the first â€” one pick is in flight at a time, because one room's clicks
     * cannot be shared.
     */
    start(
        stage: RoomStage,
        mode: RoomPickMode,
        prompt: string,
    ): Promise<RoomPickResult | undefined> {
        this.cancel();

        this.stage = stage;
        this.mode = mode;
        this.prompt = prompt;

        return new Promise<RoomPickResult | undefined>(resolve => {
            this.settle = resolve;
        });
    }

    /** Adds a furni to the run, or takes it back out if it is already in. */
    toggleFurni(objectId: number, category: RoomObjectCategoryEnum): void {
        if (this.mode !== 'furni') return;

        const existing = this.furni.find(pick => pick.furniId === objectId);

        if (existing) {
            this.furni = this.furni.filter(pick => pick.furniId !== objectId);
            this.undim(objectId, category);

            return;
        }

        const stage = this.stage;
        const handle = stage?.objects.get(category, objectId);

        if (!handle) return;

        // scalars copied out and the handle dropped: it is valid for this tick alone
        this.furni = [
            ...this.furni,
            {
                furniId: objectId,
                x: handle.location.x,
                y: handle.location.y,
                z: handle.location.z,
                rotation: handle.direction.x,
            },
        ];

        this.dim(objectId, category);
    }

    togglePlayer(objectId: number): void {
        if (this.mode !== 'player') return;

        const existing = this.players.find(pick => pick.objectId === objectId);

        if (existing) {
            this.players = this.players.filter(pick => pick.objectId !== objectId);

            return;
        }

        const unit = roomUnits.unit(objectId);

        if (!unit) return;

        this.players = [
            ...this.players,
            { playerId: unit.webId, name: unit.name, objectId },
        ];
    }

    toggleTile(x: number, y: number): void {
        if (this.mode !== 'tile') return;

        const existing = this.tiles.find(tile => tile.x === x && tile.y === y);

        this.tiles = existing
            ? this.tiles.filter(tile => tile.x !== x || tile.y !== y)
            : [...this.tiles, { x, y }];
    }

    /** A furni that left the room can no longer be a member of the run. */
    dropFurni(objectId: number, category: RoomObjectCategoryEnum): void {
        if (!this.furni.some(pick => pick.furniId === objectId)) return;

        this.furni = this.furni.filter(pick => pick.furniId !== objectId);
        this.undim(objectId, category);
    }

    hover(objectId: number | undefined): void {
        this.hoveredObjectId = objectId;
    }

    dropPlayer(objectId: number): void {
        this.players = this.players.filter(pick => pick.objectId !== objectId);
    }

    /** Hands the run's members back to whoever started it. */
    commit(): void {
        const mode = this.mode;

        if (!mode) return;

        const result: RoomPickResult = {
            mode,
            furni: this.furni,
            players: this.players,
            tiles: this.tiles,
        };

        this.finish(result);
    }

    /** Escape, a room change, or a second start: the caller hears undefined. */
    cancel(): void {
        if (!this.mode) return;

        this.finish(undefined);
    }

    private finish(result: RoomPickResult | undefined): void {
        const settle = this.settle;

        for (const member of this.dimmed) this.setAlpha(member, OPAQUE);

        this.dimmed = [];
        this.hoveredObjectId = undefined;
        this.settle = undefined;
        this.stage = undefined;
        this.mode = undefined;
        this.prompt = '';
        this.furni = [];
        this.players = [];
        this.tiles = [];

        settle?.(result);
    }

    private dim(objectId: number, category: RoomObjectCategoryEnum): void {
        const member = { objectId, category };

        this.dimmed = [...this.dimmed, member];
        this.setAlpha(member, DIMMED);
    }

    private undim(objectId: number, category: RoomObjectCategoryEnum): void {
        this.dimmed = this.dimmed.filter(member => member.objectId !== objectId);
        this.setAlpha({ objectId, category }, OPAQUE);
    }

    private setAlpha(
        member: { objectId: number; category: RoomObjectCategoryEnum },
        alpha: number,
    ): void {
        this.stage?.objects
            .get(member.category, member.objectId)
            ?.setModelValue(RoomObjectVariableEnum.FurnitureAlphaMultiplier, alpha);
    }
}

export const roomPick = new RoomPickState();
