import { RoomObjectHighlightEnum } from '@nitrodevco/nitro-api';

/*
 * The room's answer to "which one do you mean" (D-W22). A highlight is a TINT, not a
 * filter: a tint rides the sprite record's existing PAINT dirty class, allocates nothing
 * per frame and per sprite, and stays inside the culling rectangle the scene keeps from
 * the texture quad — a padded filter (glow, outline) escapes that rectangle and
 * `getBoundingRectangle()` with it, so a highlighted item would clip at the viewport edge
 * and mis-measure every anchor hung off it.
 *
 * A tint multiplies, so it can only take light away: the highlight colour is therefore a
 * cool cast the eye reads as "selected" on white furniture as well as on coloured, and the
 * focused level simply casts harder. The secondary level (D-E40) is a second hue, held
 * steady: it says "this belongs to another field of the dialog" without competing with
 * the pulse of the field the room is answering.
 */

/** The cast a member or the focused one blends toward. */
const HIGHLIGHT_COLOR = 0x4fd8ff;

/** The cast a secondary member blends toward — green, so the two fields never read as one. */
const SECONDARY_COLOR = 0x8cff7a;

/** How far each level blends at the quiet end of its pulse, and how far it swings. */
const MEMBER_BASE = 0.3;
const MEMBER_SWING = 0.14;
const FOCUSED_BASE = 0.62;
const FOCUSED_SWING = 0.18;
const SECONDARY_BASE = 0.34;

/** One breath of the pulse, in milliseconds. */
const PULSE_PERIOD = 1100;

const channel = (color: number, shift: number): number => (color >> shift) & 0xff;

/**
 * A model value as a level. `IRoomObjectModel.getValue` promises a `T` and hands back
 * `undefined` for a key nobody wrote, so anything that is not one of the lit levels reads
 * as none rather than as a highlight nobody asked for.
 */
export const toHighlight = (value: number | undefined): RoomObjectHighlightEnum =>
    value === RoomObjectHighlightEnum.Member ||
    value === RoomObjectHighlightEnum.Focused ||
    value === RoomObjectHighlightEnum.Secondary
        ? value
        : RoomObjectHighlightEnum.None;

/** Whether a level asks for anything to be drawn differently at all. */
export const isHighlighted = (level: RoomObjectHighlightEnum): boolean =>
    level !== RoomObjectHighlightEnum.None;

const blend = (color: number, toward: number, amount: number): number => {
    let blended = 0;

    for (const shift of [16, 8, 0]) {
        const from = channel(color, shift);
        const to = channel(toward, shift);

        blended |= Math.round(from + (to - from) * amount) << shift;
    }

    return blended;
};

/**
 * The tint a sprite carries at this moment: its own colour when nothing is highlighted,
 * and that colour blended toward the highlight cast when something is.
 */
export const highlightTint = (
    color: number,
    level: RoomObjectHighlightEnum,
    time: number,
): number => {
    if (!isHighlighted(level)) return color;

    if (level === RoomObjectHighlightEnum.Secondary)
        return blend(color, SECONDARY_COLOR, SECONDARY_BASE);

    const focused = level === RoomObjectHighlightEnum.Focused;
    const base = focused ? FOCUSED_BASE : MEMBER_BASE;
    const swing = focused ? FOCUSED_SWING : MEMBER_SWING;

    // 0..1, a sine so the two ends of the breath are as slow as each other
    const phase = (Math.sin((time / PULSE_PERIOD) * Math.PI * 2) + 1) / 2;

    return blend(color, HIGHLIGHT_COLOR, base + swing * phase);
};
