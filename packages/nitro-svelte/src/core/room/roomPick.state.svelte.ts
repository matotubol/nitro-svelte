import {
    RoomObjectCategoryEnum,
    RoomObjectHighlightEnum,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import type { RoomStage } from '@nitrodevco/nitro-renderer';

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
    /** which furniture type it is, so the editor can name and draw it (D-W21) */
    readonly definitionId: number;
    /** floor or wall, which is the id space that type is looked up in */
    readonly category: RoomObjectCategoryEnum;
};

export type RoomPlayerPick = {
    /** the player's persistent id, never the room unit's object id */
    readonly playerId: number;
    readonly name: string;
    /** the unit standing in the room right now, for the highlight */
    readonly objectId: number;
};

export type RoomTilePick = { readonly x: number; readonly y: number };

/** Everything one pick run has collected; exactly one list is ever non-empty. */
export type RoomPickResult = {
    readonly mode: RoomPickMode;
    readonly furni: RoomFurniPick[];
    readonly players: RoomPlayerPick[];
    readonly tiles: RoomTilePick[];
};

/** One thing the room is lighting up for this run. */
type Highlighted = { objectId: number; category: RoomObjectCategoryEnum };

/*
 * "Point at things in the room and hand them back" — the editor's half of D-W18. The
 * policy (core/room/policy/roomPick.policy) turns clicks into calls here; this class owns
 * the running pick, the answer the caller is waiting on, and the highlight the room draws
 * around the members.
 *
 * The highlight is the renderer's (D-W22): this writes a level into each member's
 * `ObjectHighlight` model value and the object's own visualization turns it into a tint on
 * its sprites. Nothing here fades, dims or draws — a picked chair has to look picked, not
 * half-deleted, and the room is the only thing that knows how to draw it.
 *
 * No geometry: a tile arrives already resolved by the engine's tile event, and a furni's
 * placement is copied off its handle at pick time (rule 8 — the handle is not kept).
 */
export class RoomPickState {
    /** the mode of the running pick, or undefined while nothing is being picked */
    mode: RoomPickMode | undefined = $state.raw(undefined);
    /** what a caller may show as "pick two exits", already translated */
    prompt = $state('');
    /** how many members the caller will take; 0 is as many as the author points at */
    limit = $state(0);

    /**
     * The member a list row is hovered over, so the room can say which one it is. Screen
     * feedback only — it is never part of the answer.
     */
    hoveredObjectId: number | undefined = $state.raw(undefined);

    /** the running pick's members, replaced wholesale so views re-render on a toggle */
    furni: RoomFurniPick[] = $state.raw([]);
    players: RoomPlayerPick[] = $state.raw([]);
    tiles: RoomTilePick[] = $state.raw([]);

    /** resolved by commit() with the picks, or by cancel() with undefined */
    private settle: ((result: RoomPickResult | undefined) => void) | undefined;
    /** what this run has lit up, so cancelling puts every one of them back */
    private highlighted: Highlighted[] = [];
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
     * cancels the first — one pick is in flight at a time, because one room's clicks
     * cannot be shared. A `limit` of 1 is a field that holds one thing: the next click
     * replaces the member instead of adding to it.
     */
    start(
        stage: RoomStage,
        mode: RoomPickMode,
        prompt: string,
        limit = 0,
    ): Promise<RoomPickResult | undefined> {
        this.cancel();

        this.stage = stage;
        this.mode = mode;
        this.prompt = prompt;
        this.limit = limit;

        return new Promise<RoomPickResult | undefined>(resolve => {
            this.settle = resolve;
        });
    }

    /** Adds a furni to the run, or takes it back out if it is already in. */
    toggleFurni(objectId: number, category: RoomObjectCategoryEnum): void {
        if (this.mode !== 'furni') return;

        if (this.furni.some(pick => pick.furniId === objectId)) {
            this.furni = this.furni.filter(pick => pick.furniId !== objectId);

            this.forget({ objectId, category });

            return;
        }

        const stage = this.stage;
        const handle = stage?.objects.get(category, objectId);

        if (!handle) return;

        // scalars copied out and the handle dropped: it is valid for this tick alone
        const pick: RoomFurniPick = {
            furniId: objectId,
            x: handle.location.x,
            y: handle.location.y,
            z: handle.location.z,
            rotation: handle.direction.x,
            definitionId:
                handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureTypeId) ??
                0,
            category,
        };

        this.furni = [...this.clearedIfSingle(this.furni), pick];

        this.light({ objectId, category });
    }

    togglePlayer(objectId: number): void {
        if (this.mode !== 'player') return;

        const unitMember = { objectId, category: RoomObjectCategoryEnum.Unit };

        if (this.players.some(pick => pick.objectId === objectId)) {
            this.players = this.players.filter(pick => pick.objectId !== objectId);

            this.forget(unitMember);

            return;
        }

        const unit = roomUnits.unit(objectId);

        if (!unit) return;

        this.players = [
            ...this.clearedIfSingle(this.players),
            { playerId: unit.webId, name: unit.name, objectId },
        ];

        this.light(unitMember);
    }

    toggleTile(x: number, y: number): void {
        if (this.mode !== 'tile') return;

        const existing = this.tiles.find(tile => tile.x === x && tile.y === y);

        this.tiles = existing
            ? this.tiles.filter(tile => tile.x !== x || tile.y !== y)
            : [...this.clearedIfSingle(this.tiles), { x, y }];
    }

    /** A furni that left the room can no longer be a member of the run. */
    dropFurni(objectId: number, category: RoomObjectCategoryEnum): void {
        if (!this.furni.some(pick => pick.furniId === objectId)) return;

        this.furni = this.furni.filter(pick => pick.furniId !== objectId);

        this.forget({ objectId, category });
    }

    dropPlayer(objectId: number): void {
        if (!this.players.some(pick => pick.objectId === objectId)) return;

        this.players = this.players.filter(pick => pick.objectId !== objectId);

        this.forget({ objectId, category: RoomObjectCategoryEnum.Unit });
    }

    /** Lights the member a list row names harder, and puts the one before it back. */
    hover(objectId: number | undefined): void {
        if (this.hoveredObjectId === objectId) return;

        const previous = this.hoveredObjectId;

        this.hoveredObjectId = objectId;

        for (const member of this.highlighted) {
            if (member.objectId !== previous && member.objectId !== objectId) continue;

            this.setHighlight(
                member,
                member.objectId === objectId
                    ? RoomObjectHighlightEnum.Focused
                    : RoomObjectHighlightEnum.Member,
            );
        }
    }

    /** Hands the run's members back to whoever started it. */
    commit(): void {
        const mode = this.mode;

        if (!mode) return;

        this.finish({
            mode,
            furni: this.furni,
            players: this.players,
            tiles: this.tiles,
        });
    }

    /** Escape, a room change, or a second start: the caller hears undefined. */
    cancel(): void {
        if (!this.mode) return;

        this.finish(undefined);
    }

    private finish(result: RoomPickResult | undefined): void {
        const settle = this.settle;

        this.darkenAll();

        this.hoveredObjectId = undefined;
        this.settle = undefined;
        this.stage = undefined;
        this.mode = undefined;
        this.prompt = '';
        this.limit = 0;
        this.furni = [];
        this.players = [];
        this.tiles = [];

        settle?.(result);
    }

    /** A field that holds one thing drops whatever it held before taking the next. */
    private clearedIfSingle<T>(members: T[]): T[] {
        if (this.limit !== 1) return members;

        this.darkenAll();

        return [];
    }

    private darkenAll(): void {
        for (const member of this.highlighted)
            this.setHighlight(member, RoomObjectHighlightEnum.None);

        this.highlighted = [];
    }

    private light(member: Highlighted): void {
        this.highlighted = [...this.highlighted, member];

        this.setHighlight(member, RoomObjectHighlightEnum.Member);
    }

    private forget(member: Highlighted): void {
        this.highlighted = this.highlighted.filter(
            lit => lit.objectId !== member.objectId,
        );

        this.setHighlight(member, RoomObjectHighlightEnum.None);
    }

    private setHighlight(member: Highlighted, level: RoomObjectHighlightEnum): void {
        this.stage?.objects
            .get(member.category, member.objectId)
            ?.setModelValue(RoomObjectVariableEnum.ObjectHighlight, level);
    }
}

export const roomPick = new RoomPickState();
