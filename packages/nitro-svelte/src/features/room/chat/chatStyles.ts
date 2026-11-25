/*
 * Bubble styles: only the ids that `chatstyles.xml` lists AND the bundle ships art for.
 * `hasFace` / `anonymous` come from each style's flash `regPoints` — a style with no
 * `faceXY` has no avatar slot, and an anonymous one carries neither a tail nor the
 * "Name: " prefix. Every other number lives in chatBubbleStyles.css.
 */

export type ChatStyle = {
    id: number;
    /** Reserved for the server (bots, wired, notifications) — never user selectable. */
    system: boolean;
    hcOnly: boolean;
    ambassadorOnly: boolean;
    /** The style paints an avatar head into the bubble. */
    hasFace: boolean;
    /** No tail, no "Name: " prefix. */
    anonymous: boolean;
};

const style = (id: number, flags: Partial<Omit<ChatStyle, 'id'>> = {}): ChatStyle => ({
    id,
    system: false,
    hcOnly: false,
    ambassadorOnly: false,
    hasFace: true,
    anonymous: false,
    ...flags,
});

export const GENERIC_CHAT_STYLE_ID = 1;

export const CHAT_STYLES: readonly ChatStyle[] = [
    style(0),
    style(GENERIC_CHAT_STYLE_ID, { system: true, hasFace: false, anonymous: true }),
    style(2, { system: true, hasFace: false }), // bot
    style(3),
    style(4),
    style(5),
    style(6),
    style(7),
    style(8, { system: true, hasFace: false }), // fortune_teller
    style(9, { hcOnly: true }),
    style(10, { hcOnly: true }),
    style(11, { hcOnly: true }),
    style(12, { hcOnly: true }),
    style(13, { hcOnly: true }),
    style(14, { hcOnly: true }),
    style(15, { hcOnly: true }),
    style(16, { hcOnly: true }),
    style(17, { hcOnly: true }),
    // art ships for 18 but chatstyles.xml never lists it; renderable, never offered
    style(18, { system: true }),
    style(19, { hcOnly: true }),
    style(20, { hcOnly: true }),
    style(21, { hcOnly: true }),
    style(22, { hcOnly: true }),
    style(23), // staff
    style(24, { hcOnly: true }),
    style(25, { hcOnly: true }),
    style(26, { hcOnly: true }),
    style(27, { hcOnly: true }),
    style(28, { system: true, hasFace: false }), // parrot
    style(29, { hcOnly: true }),
    style(30, { system: true, hasFace: false }), // bot_guide
    style(32, { system: true, hasFace: false }), // skelestock
    style(33, { system: true }), // bot_frank_large
    style(34, { system: true, anonymous: true }), // notification
    style(35, { system: true, hasFace: false }), // goat
    style(36, { system: true }), // santa
    style(37, { ambassadorOnly: true }),
    style(38, { system: true }), // radio
];

const BY_ID = new Map(CHAT_STYLES.map(entry => [entry.id, entry]));

export const DEFAULT_CHAT_STYLE = CHAT_STYLES[0];

/** Unknown ids (NFT styles, a hotel's own) resolve to `normal` — never a skinless box. */
export const chatStyleFor = (id: number): ChatStyle =>
    BY_ID.get(id) ?? DEFAULT_CHAT_STYLE;

/** What the picker offers, gated on membership. */
export const selectableChatStyles = (hasClub: boolean): ChatStyle[] =>
    CHAT_STYLES.filter(
        entry => !entry.system && !entry.ambassadorOnly && (!entry.hcOnly || hasClub),
    );

/**
 * `HabboFreeFlowChat.chatFontSizeScale`, indexed by `chatFontSizeMode` 0..4 — not a
 * linear ladder, it opens up at the top end. Labels are `ChatStyleSelector`'s.
 */
export const CHAT_FONT_SCALES: readonly { label: string; scale: number }[] = [
    { label: 'S', scale: 1 },
    { label: 'M', scale: 1.15 },
    { label: 'L', scale: 1.3 },
    { label: 'XL', scale: 1.5 },
    { label: 'XXL', scale: 1.75 },
];
