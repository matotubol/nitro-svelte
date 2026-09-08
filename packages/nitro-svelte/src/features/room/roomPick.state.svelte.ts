import {
    RoomObjectCategoryEnum,
    RoomObjectHighlightEnum,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import type { RoomStage, TileHighlight } from '@nitrodevco/nitro-renderer';

import { roomScope } from '#base/runtime/session/scopes';

/** What a click may put into a field: the piece clicked, the tile clicked, or the kind of the piece clicked. */
export type RoomPickForm = 'furni' | 'tile' | 'definition';

/** One picked furni, with the live placement and state the editor stores as its snapshot. */
export type RoomFurniPick = {
    /** the furniture's own id, which is also its room object id */
    readonly furniId: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly rotation: number;
    /** the state it showed when picked, so a snapshot can put it back (D-E36) */
    readonly state: number;
    /** which furniture type it is, so the editor can name and draw it (D-W21) */
    readonly definitionId: number;
    /** floor or wall, which is the id space that type is looked up in */
    readonly category: RoomObjectCategoryEnum;
};

export type RoomTilePick = { readonly x: number; readonly y: number };

/** A piece a field already holds, as the document names it; the room finds its category. */
export type RoomFurniMember = { readonly furniId: number };

/** One pick field of the dialog the room is answering: what it may take and what it holds now. */
export type RoomPickField = {
    readonly id: string;
    readonly forms: readonly RoomPickForm[];
    readonly furni: readonly RoomFurniMember[];
    readonly tiles: readonly RoomTilePick[];
    /** a kind of furniture, which lights every piece of it in the room */
    readonly definition: number | undefined;
};

/** The dialog's pick fields together, and the one the room's clicks go to (D-E40). */
export type RoomPickPlan = {
    readonly fields: readonly RoomPickField[];
    readonly armed: string;
};

/** What one room click resolved to, handed to whoever owns the armed field's value. */
export type RoomPickClick =
    | { readonly form: 'furni'; readonly pick: RoomFurniPick }
    | { readonly form: 'tile'; readonly tile: RoomTilePick }
    | { readonly form: 'definition'; readonly pick: RoomFurniPick };

/** Which member a list row is hovering: an object in the room, or a tile. */
export type RoomPickHover =
    { readonly objectId: number } | { readonly tile: RoomTilePick };

type Lit = { readonly objectId: number; readonly category: RoomObjectCategoryEnum };

type LitEntry = {
    readonly member: Lit | undefined;
    readonly tile: RoomTilePick | undefined;
    readonly level: RoomObjectHighlightEnum;
};

const furniKey = (objectId: number, category: RoomObjectCategoryEnum): string =>
    `f${String(category)}:${String(objectId)}`;

const tileKey = (tile: RoomTilePick): string => `t${String(tile.x)},${String(tile.y)}`;

const FURNI_CATEGORIES: readonly RoomObjectCategoryEnum[] = [
    RoomObjectCategoryEnum.Floor,
    RoomObjectCategoryEnum.Wall,
];

/* eslint-disable svelte/prefer-svelte-reactivity -- the lit table is engine plumbing: no view reads it, and a SvelteMap would make every relight a reactive read. */

/*
 * "Point at things in the room and hand them back" — the room's half of D-E40. A dialog
 * arms one of its pick fields; from then until it is disarmed every room click lands in
 * that field, and the room lights what every field of the dialog holds: the armed one's
 * members pulse, the others' hold steady, the one a list row hovers is focused. The
 * policy (features/room/policy/roomPick.policy) turns clicks into calls here; this class owns
 * the running plan, resolves a click to the form the armed field takes, and keeps the
 * room's highlight in step with the plan it was last given.
 *
 * It owns no value: the field's value belongs to whoever armed it, which hands back the
 * next picture through `arm` after every click. The highlight is the renderer's (D-W22,
 * D-E41): a level written into each member's `ObjectHighlight` model value, and the lit
 * tiles handed to the stage as one set.
 *
 * No geometry: a tile arrives already resolved by the engine's tile event, and a furni's
 * placement is copied off its handle at click time (rule 8 — the handle is not kept).
 */
export class RoomPickState {
    /** the dialog the room is answering, or undefined while nothing is armed */
    plan: RoomPickPlan | undefined = $state.raw(undefined);

    /** what the last click was, when the armed field could not take it; cleared by the next click it can */
    refused: RoomPickForm | undefined = $state.raw(undefined);

    /**
     * The member a list row is hovered over, so the room can say which one it is. Screen
     * feedback only, and deliberately not reactive: `arm` runs inside the editor's effect,
     * and a rune it read there would re-run that effect on every hover.
     */
    private hovered: RoomPickHover | undefined;
    private onclick: ((fieldId: string, click: RoomPickClick) => void) | undefined;
    /** the stage the plan was armed on; a room change disarms rather than writing to it */
    private stage: RoomStage | undefined;
    /** what is lit right now, by key, so the next picture only touches what changed */
    private lit = new Map<string, LitEntry>();

    constructor() {
        roomScope.onReset(() => this.disarm());
    }

    get isPicking(): boolean {
        return this.plan !== undefined;
    }

    /** The field the room's clicks go to, or undefined while nothing is armed. */
    get armedField(): RoomPickField | undefined {
        const plan = this.plan;

        return plan?.fields.find(field => field.id === plan.armed);
    }

    /**
     * Arms a plan: from now on clicks reach `onclick` for the armed field, and the room
     * lights what the plan's fields hold. Called again with the next picture after every
     * change, so the highlight follows the value rather than a copy of it. Runs inside
     * the editor's effect, so it writes `plan` and never reads it back.
     */
    arm(
        stage: RoomStage,
        plan: RoomPickPlan,
        onclick: (fieldId: string, click: RoomPickClick) => void,
    ): void {
        if (this.stage !== stage) this.darkenAll();

        this.stage = stage;
        this.plan = plan;
        this.onclick = onclick;

        this.relight(plan);
    }

    /** Escape, a closed dialog, a room change: nothing is lit and clicks are the room's again. */
    disarm(): void {
        this.darkenAll();

        this.plan = undefined;
        this.onclick = undefined;
        this.stage = undefined;
        this.hovered = undefined;
        this.refused = undefined;
    }

    /** A furni clicked: the piece itself where the field takes one, else its kind, else refused. */
    clickFurni(objectId: number, category: RoomObjectCategoryEnum): void {
        const field = this.armedField;

        if (!field) return;

        const form = field.forms.includes('furni')
            ? 'furni'
            : field.forms.includes('definition')
              ? 'definition'
              : undefined;

        if (!form) {
            this.refused = 'furni';

            return;
        }

        const handle = this.stage?.objects.get(category, objectId);

        if (!handle) return;

        // scalars copied out and the handle dropped: it is valid for this tick alone
        const pick: RoomFurniPick = {
            furniId: objectId,
            x: handle.location.x,
            y: handle.location.y,
            z: handle.location.z,
            rotation: handle.direction.x,
            state: handle.state,
            definitionId:
                handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureTypeId) ??
                0,
            category,
        };

        this.refused = undefined;
        this.onclick?.(field.id, { form, pick });
    }

    clickTile(x: number, y: number): void {
        const field = this.armedField;

        if (!field) return;

        if (!field.forms.includes('tile')) {
            this.refused = 'tile';

            return;
        }

        this.refused = undefined;
        this.onclick?.(field.id, { form: 'tile', tile: { x, y } });
    }

    /** A lit member that left the room is no longer lit; the field keeps naming it until its owner drops it. */
    forgetObject(objectId: number, category: RoomObjectCategoryEnum): void {
        this.lit.delete(furniKey(objectId, category));
    }

    /** Lights the member a list row names harder, and puts the one before it back. */
    hover(target: RoomPickHover | undefined): void {
        this.hovered = target;

        if (this.plan) this.relight(this.plan);
    }

    /** The picture the plan asks for, keyed the way `lit` is: the armed field's members over the others'. */
    private wanted(plan: RoomPickPlan): Map<string, LitEntry> {
        const stage = this.stage;
        const result = new Map<string, LitEntry>();

        if (!stage) return result;

        const hovered = this.hovered;

        const put = (
            key: string,
            member: Lit | undefined,
            tile: RoomTilePick | undefined,
            base: RoomObjectHighlightEnum,
        ) => {
            const focused =
                hovered !== undefined &&
                ('objectId' in hovered
                    ? member?.objectId === hovered.objectId
                    : tile?.x === hovered.tile.x && tile.y === hovered.tile.y);
            const existing = result.get(key);

            // a member of the armed field and of another: the answering field's level wins
            if (existing && existing.level !== RoomObjectHighlightEnum.Secondary)
                return;

            result.set(key, {
                member,
                tile,
                level: focused ? RoomObjectHighlightEnum.Focused : base,
            });
        };

        // the other fields first, so the armed field's levels overwrite theirs
        const ordered = [...plan.fields].sort(
            (left, right) =>
                Number(left.id === plan.armed) - Number(right.id === plan.armed),
        );

        for (const field of ordered) {
            const base =
                field.id === plan.armed
                    ? RoomObjectHighlightEnum.Member
                    : RoomObjectHighlightEnum.Secondary;

            for (const member of field.furni) {
                const found = this.find(stage, member.furniId);

                if (found)
                    put(
                        furniKey(found.objectId, found.category),
                        found,
                        undefined,
                        base,
                    );
            }

            for (const tile of field.tiles) put(tileKey(tile), undefined, tile, base);

            if (field.definition !== undefined) {
                for (const piece of this.ofKind(stage, field.definition)) {
                    put(
                        furniKey(piece.objectId, piece.category),
                        piece,
                        undefined,
                        base,
                    );
                }
            }
        }

        return result;
    }

    /** Writes the difference between what is lit and what the plan wants. */
    private relight(plan: RoomPickPlan): void {
        const stage = this.stage;

        if (!stage) return;

        const wanted = this.wanted(plan);
        let tilesChanged = false;

        for (const [key, entry] of this.lit) {
            if (wanted.get(key)?.level === entry.level) continue;

            if (entry.member && !wanted.has(key))
                this.setHighlight(stage, entry.member, RoomObjectHighlightEnum.None);
            if (entry.tile) tilesChanged = true;
        }

        for (const [key, entry] of wanted) {
            if (this.lit.get(key)?.level === entry.level) continue;

            if (entry.member) this.setHighlight(stage, entry.member, entry.level);
            if (entry.tile) tilesChanged = true;
        }

        this.lit = wanted;

        if (tilesChanged) stage.setTileHighlights(this.tilesLit());
    }

    private darkenAll(): void {
        const stage = this.stage;

        if (stage) {
            for (const entry of this.lit.values()) {
                if (entry.member)
                    this.setHighlight(
                        stage,
                        entry.member,
                        RoomObjectHighlightEnum.None,
                    );
            }

            if (this.tilesLit().length > 0) stage.setTileHighlights([]);
        }

        this.lit = new Map();
    }

    private tilesLit(): TileHighlight[] {
        const tiles: TileHighlight[] = [];

        for (const entry of this.lit.values()) {
            if (entry.tile)
                tiles.push({ x: entry.tile.x, y: entry.tile.y, level: entry.level });
        }

        return tiles;
    }

    /** A piece the document names by id alone: the room says whether it is on the floor or a wall. */
    private find(stage: RoomStage, furniId: number): Lit | undefined {
        for (const category of FURNI_CATEGORIES) {
            if (stage.objects.get(category, furniId))
                return { objectId: furniId, category };
        }

        return undefined;
    }

    private ofKind(stage: RoomStage, definitionId: number): Lit[] {
        return stage.objects
            .all()
            .filter(
                handle =>
                    FURNI_CATEGORIES.includes(handle.category) &&
                    handle.getModelValue<number>(
                        RoomObjectVariableEnum.FurnitureTypeId,
                    ) === definitionId,
            )
            .map(handle => ({ objectId: handle.id, category: handle.category }));
    }

    private setHighlight(
        stage: RoomStage,
        member: Lit,
        level: RoomObjectHighlightEnum,
    ): void {
        stage.objects
            .get(member.category, member.objectId)
            ?.setModelValue(RoomObjectVariableEnum.ObjectHighlight, level);
    }
}

export const roomPick = new RoomPickState();
