import type { Texture } from 'pixi.js';

/**
 * The AtlasArena slot brand, and nothing else.
 *
 * A leaf on purpose, and in `utils` on purpose. `TextureUtils.destroyTexture` must
 * refuse a slot and `AtlasArena` must brand one, so defining the brand in either file
 * makes the other import it — `utils/TextureUtils` -> `stage/gpu/AtlasArena` ->
 * `utils/TextureUtils` was a live bidirectional ESM cycle, safe only for as long as
 * neither module body happened to call across it during evaluation. A module that
 * imports nothing at runtime (the `Texture` import is type-only and erased) cannot be
 * half-initialised in any bundling order, so `isAtlasSlotTexture` can never read
 * `undefined` at the moment `destroyTexture` asks it — which would silently re-enable
 * the page-kill the brand exists to prevent. Living in `utils` also drops the second
 * `utils` -> `stage` edge: `BatchGroupCacheControl` (the patch's control surface, which
 * has to stay lint-fenced in `stage/gpu`) is now the only one. Same shape, same reason,
 * as `IsDev`.
 *
 * bound (leak rule 4): a `WeakSet` keyed by the slot `Texture` — entries vanish with the
 * texture, and no other bound is needed or possible. A uid-keyed map could not do this
 * job at all: `uid('texture')` and `uid('textureSource')` are separate counters both
 * starting at 0 (pixi `utils/data/uid.mjs`), so the two namespaces alias numerically and
 * a page source's uid would answer `true` for some unrelated slot.
 */
const ATLAS_SLOTS = new WeakSet<Texture>();

/**
 * `AtlasArena` only: brand a freshly minted slot at its mint site. Nothing else may add
 * to the set — the predicate below is a claim about ownership ("this texture's life is
 * the arena's to end"), not about shape, so a second writer would make it a guess.
 */
export const brandAtlasSlot = (texture: Texture): void => {
    ATLAS_SLOTS.add(texture);
};

/**
 * True for a texture minted as an AtlasArena slot — a sub-rect view onto a shared page.
 * The only safe reaction to one outside the arena is to leave it alone:
 * `texture.destroy(true)` on a slot destroys the whole page and every other live avatar
 * frame on it, plus the page's RenderTarget.
 */
export const isAtlasSlotTexture = (texture: Texture | undefined | null): boolean =>
    !!texture && ATLAS_SLOTS.has(texture);
