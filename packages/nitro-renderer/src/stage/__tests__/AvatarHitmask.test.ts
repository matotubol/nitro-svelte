import { BufferImageSource, Container, Sprite, Texture, TextureSource } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import type { AvatarRasterHost } from '../../avatar/host/AvatarRasterHost';
import {
    GetAvatarRasterHost,
    SetAvatarRasterHost,
} from '../../avatar/host/GetAvatarRasterHost';
import type { AtlasPageFactory } from '../gpu/AtlasArena';
import { AtlasArena } from '../gpu/AtlasArena';
import { ReclaimQueue } from '../gpu/ReclaimQueue';
import {
    AvatarHitmaskRegistry,
    ensureAvatarHitCapture,
} from '../interaction/AvatarHitmask';

// two idle rounds: part-mask warm build, then pose composition (setTimeout fallback = 16ms)
const idle = () => new Promise(resolve => setTimeout(resolve, 40));

const rgba = (
    width: number,
    height: number,
    alphaAt: (x: number, y: number) => number,
): Uint8Array => {
    const data = new Uint8Array(width * height * 4);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) data[(x + y * width) * 4 + 3] = alphaAt(x, y);
    }

    return data;
};

const cpuTexture = (
    width: number,
    height: number,
    alphaAt: (x: number, y: number) => number,
): Texture =>
    new Texture({
        source: new BufferImageSource({
            resource: rgba(width, height, alphaAt),
            width,
            height,
        }),
    });

// render target stand-in: the registry only reads source identity + logical dims
const makeTarget = (width: number, height: number): Texture =>
    new Texture({ source: new TextureSource({ width, height }) });

describe('AvatarHitmaskRegistry', () => {
    it('composes a 2-part pose: offsets, flip mirror, hidden pixels, tolerance threshold', async () => {
        const registry = new AvatarHitmaskRegistry();
        const target = makeTarget(8, 8);

        // part A: 2x2 alpha 200, wrapper-positioned at (1,1) like composeBodyParts does
        const wrapA = new Container();

        wrapA.position.set(1, 1);
        wrapA.addChild(new Sprite(cpuTexture(2, 2, () => 200)));

        // part B: col0 opaque / col1 transparent, x-flipped spanning x in [4,6)
        const spriteB = new Sprite(cpuTexture(2, 1, x => (x === 0 ? 255 : 0)));

        spriteB.scale.x = -1;
        spriteB.position.set(6, 0);

        const root = new Container();

        root.addChild(wrapA);
        root.addChild(spriteB);

        registry.capture(root, target);

        // capture schedules compose eagerly; this consult exercises the demand path too
        registry.test(target, 0, 0, 128);

        await idle();
        await idle();

        expect(registry.bounds(target)).toEqual({ x: 1, y: 0, width: 5, height: 3 });
        // part A pixels land at (1,1)-(2,2); the threshold works on the composed alpha
        expect(registry.test(target, 1, 1, 128)).toBe(true);
        expect(registry.test(target, 2, 2, 128)).toBe(true);
        expect(registry.test(target, 2, 2, 201)).toBe(false);

        // flipped part B: texture col0 (opaque) renders at target x=5, col1 at x=4
        expect(registry.test(target, 5, 0, 128)).toBe(true);
        expect(registry.test(target, 4, 0, 128)).toBe(false);

        // hidden pixels: inside the target, outside every part
        expect(registry.test(target, 0, 0, 128)).toBe(false);
        expect(registry.test(target, 3, 5, 128)).toBe(false);
        expect(registry.test(target, 7, 7, 128)).toBe(false);
    });

    it('pending fallback is the part-rect union — never the full target AABB', () => {
        const registry = new AvatarHitmaskRegistry();
        const target = makeTarget(8, 8);
        const wrap = new Container();

        wrap.position.set(1, 1);
        wrap.addChild(new Sprite(cpuTexture(2, 2, () => 255)));

        const root = new Container();

        root.addChild(wrap);

        registry.capture(root, target);

        // no idle yet: mask still composing
        expect(registry.test(target, 1, 1, 128)).toBe(true);
        expect(registry.test(target, 7, 7, 128)).toBe(false);
        expect(registry.test(target, 5, 1, 128)).toBe(false);

        // unknown textures are not the registry's business
        expect(registry.test(makeTarget(4, 4), 0, 0, 128)).toBeUndefined();
    });

    it('recapture invalidates instantly: the old pose mask never answers for the new pose', async () => {
        const registry = new AvatarHitmaskRegistry();
        const target = makeTarget(8, 8);

        const pose = (x: number, y: number): Container => {
            const wrap = new Container();

            wrap.position.set(x, y);
            wrap.addChild(new Sprite(cpuTexture(2, 2, () => 255)));

            const root = new Container();

            root.addChild(wrap);

            return root;
        };

        registry.capture(pose(0, 0), target);
        registry.test(target, 0, 0, 128);

        await idle();
        await idle();

        expect(registry.test(target, 0, 0, 128)).toBe(true);
        expect(registry.test(target, 5, 5, 128)).toBe(false);

        // same texture repainted in place with a new pose (the in-place getImage path)
        registry.capture(pose(4, 4), target);

        // instant: the stale mask is gone, the new pose's rects answer
        expect(registry.test(target, 0, 0, 128)).toBe(false);
        expect(registry.test(target, 5, 5, 128)).toBe(true);

        await idle();
        await idle();

        expect(registry.test(target, 0, 0, 128)).toBe(false);
        expect(registry.test(target, 5, 5, 128)).toBe(true);
    });

    it('chains through captured render-target parts (the h_50 resample path)', async () => {
        const registry = new AvatarHitmaskRegistry();

        // dep render: a 2x2 opaque part composed into its own target
        const depTarget = makeTarget(2, 2);
        const depRoot = new Container();

        depRoot.addChild(new Sprite(cpuTexture(2, 2, () => 255)));
        registry.capture(depRoot, depTarget);

        // body render references the dep target texture as a leaf
        const bodyTarget = makeTarget(8, 8);
        const bodySprite = new Sprite(depTarget);

        bodySprite.position.set(3, 3);

        const bodyRoot = new Container();

        bodyRoot.addChild(bodySprite);
        registry.capture(bodyRoot, bodyTarget);

        // trigger both compositions, then let the chain settle over idle rounds
        registry.test(depTarget, 0, 0, 128);
        registry.test(bodyTarget, 3, 3, 128);

        await idle();
        await idle();
        await idle();

        expect(registry.test(bodyTarget, 3, 3, 128)).toBe(true);
        expect(registry.test(bodyTarget, 4, 4, 128)).toBe(true);
        expect(registry.test(bodyTarget, 0, 0, 128)).toBe(false);
        expect(registry.test(bodyTarget, 6, 6, 128)).toBe(false);
    });

    it('composes eagerly on capture: transparent pixels reject without any prior test()', async () => {
        const registry = new AvatarHitmaskRegistry();
        const target = makeTarget(8, 8);
        const wrap = new Container();

        wrap.position.set(1, 1);
        // left half opaque, right half transparent: the rect union would accept all of it
        wrap.addChild(new Sprite(cpuTexture(4, 2, x => (x < 2 ? 255 : 0))));

        const root = new Container();

        root.addChild(wrap);
        registry.capture(root, target);

        await idle();
        await idle();

        // no test() ever primed composition; the FIRST consult must be pixel-accurate
        expect(registry.test(target, 4, 1, 128)).toBe(false);
        expect(registry.test(target, 1, 1, 128)).toBe(true);
    });

    it('chained dep composes without any test() on the dep target', async () => {
        const registry = new AvatarHitmaskRegistry();
        const depTarget = makeTarget(2, 2);
        const depRoot = new Container();

        // only (0,0) opaque: the dep's rect fallback would accept the whole 2x2
        depRoot.addChild(
            new Sprite(cpuTexture(2, 2, (x, y) => (x === 0 && y === 0 ? 255 : 0))),
        );
        registry.capture(depRoot, depTarget);

        const bodyTarget = makeTarget(8, 8);
        const bodySprite = new Sprite(depTarget);

        bodySprite.position.set(3, 3);

        const bodyRoot = new Container();

        bodyRoot.addChild(bodySprite);
        registry.capture(bodyRoot, bodyTarget);

        // production only ever consults the body texture, never the part target
        registry.test(bodyTarget, 3, 3, 128);

        await idle();
        await idle();
        await idle();

        expect(registry.test(bodyTarget, 3, 3, 128)).toBe(true);
        expect(registry.test(bodyTarget, 4, 4, 128)).toBe(false);
        expect(registry.test(bodyTarget, 0, 0, 128)).toBe(false);
    });

    it('re-capturing a composed layout answers pixel-accurately with no idle round', async () => {
        const registry = new AvatarHitmaskRegistry();
        const target = makeTarget(8, 8);
        // same Texture instance across captures: the memo keys on texture uid + transform
        const tex = cpuTexture(2, 2, (x, y) => (x === 0 && y === 0 ? 255 : 0));

        const pose = (x: number, y: number): Container => {
            const root = new Container();
            const sprite = new Sprite(tex);

            sprite.position.set(x, y);
            root.addChild(sprite);

            return root;
        };

        registry.capture(pose(1, 1), target);

        await idle();
        await idle();

        expect(registry.test(target, 1, 1, 128)).toBe(true);

        registry.capture(pose(4, 4), target);

        await idle();
        await idle();

        expect(registry.test(target, 4, 4, 128)).toBe(true);

        // back to layout A: the memoized mask installs at capture, BEFORE any idle round
        registry.capture(pose(1, 1), target);

        expect(registry.test(target, 1, 1, 128)).toBe(true);
        expect(registry.test(target, 2, 2, 128)).toBe(false);
    });
});

// The aliasing hazard the atlas itself created, and the reason the registry keys by
// Texture rather than TextureSource: every slot of a page reports the SAME source, so
// source keying would have handed one avatar's pose mask to ~314 other avatars.
describe('AvatarHitmaskRegistry under AtlasArena slots', () => {
    it('two slots on one page keep distinct masks', async () => {
        const registry = new AvatarHitmaskRegistry();
        const createPage: AtlasPageFactory = size =>
            new Texture({ source: new TextureSource({ width: size, height: size }) });
        const arena = new AtlasArena(new ReclaimQueue(), { createPage });

        const left = arena.lease(90, 130)!.texture;
        const right = arena.lease(90, 130)!.texture;

        // the premise: two distinct Textures, one shared page source
        expect(left).not.toBe(right);
        expect(left.source).toBe(right.source);

        const pose = (x: number, y: number): Container => {
            const wrap = new Container();

            wrap.position.set(x, y);
            wrap.addChild(new Sprite(cpuTexture(2, 2, () => 255)));

            const root = new Container();

            root.addChild(wrap);

            return root;
        };

        registry.capture(pose(0, 0), left);
        registry.capture(pose(40, 60), right);

        await idle();
        await idle();

        // each slot answers for its own pose; source keying would have made the second
        // capture overwrite the first and both would report the (40,60) blob
        expect(registry.test(left, 0, 0, 128)).toBe(true);
        expect(registry.test(left, 41, 61, 128)).toBe(false);
        expect(registry.test(right, 41, 61, 128)).toBe(true);
        expect(registry.test(right, 0, 0, 128)).toBe(false);

        // and a slot the registry never saw is not claimed as avatar-composed at all
        expect(registry.has(arena.lease(90, 130)!.texture)).toBe(false);
    });

    // bindPart's non-chained fallback is SOURCE-keyed (`peekHitmask(texture.source)`),
    // and a slot's source is the shared page. A composed frame can legitimately appear
    // as a PART (AvatarImageView sprites one), so the fallback must refuse a slot rather
    // than hand this part one avatar's mask for every frame on the page. It degrades to
    // the part's rect, exactly as `rectOnly` does — and, critically, the surrounding
    // pose still COMPOSES: returning null instead would stall the whole mask behind 60
    // idle retries and leave every other part on its rect too.
    it('a slot part degrades to its rect without source-keying the page', async () => {
        const registry = new AvatarHitmaskRegistry();
        const target = makeTarget(8, 8);
        // a CPU-readable page whose alpha is 0 everywhere: if the slot part were
        // source-keyed against it, the composed mask would read 0 through the slot
        const createPage: AtlasPageFactory = size =>
            new Texture({
                source: new BufferImageSource({
                    resource: new Uint8Array(size * size * 4),
                    width: size,
                    height: size,
                }),
            });
        const slot = new AtlasArena(new ReclaimQueue(), { createPage }).lease(
            90,
            130,
        )!.texture;

        // part A covers the whole target and is transparent on its right half
        const wrapA = new Container();

        wrapA.addChild(new Sprite(cpuTexture(8, 8, x => (x < 4 ? 255 : 0))));

        // part B is the slot, confined to the top-left 2x2
        const wrapB = new Container();
        const slotSprite = new Sprite(slot);

        slotSprite.setSize(2, 2);
        wrapB.addChild(slotSprite);

        const root = new Container();

        root.addChild(wrapA, wrapB);
        registry.capture(root, target);

        await idle();
        await idle();

        // the pose composed at all: A's transparent half is a MISS, which the part-rect
        // fallback (the state if bindPart had returned null for the slot) cannot produce
        expect(registry.test(target, 6, 6, 128)).toBe(false);
        // A's opaque half still hits
        expect(registry.test(target, 1, 5, 128)).toBe(true);
        // and the slot part contributes its rect, not the page's all-zero alpha
        expect(registry.test(target, 0, 0, 128)).toBe(true);
    });
});

describe('ensureAvatarHitCapture', () => {
    it('wraps the active host once, delegates renders, and captures each one', () => {
        const registry = new AvatarHitmaskRegistry();
        const rendered: Container[] = [];
        const frameTexture = makeTarget(4, 4);
        const scratchTexture = makeTarget(4, 4);
        const handleFor = (texture: Texture) => ({
            texture,
            alive: true,
            retain() {
                return this;
            },
            release() {
                /* noop */
            },
        });
        const fakeHost: AvatarRasterHost = {
            leaseFrame: () => handleFor(frameTexture),
            leaseScratch: () => handleFor(scratchTexture),
            render: container => {
                rendered.push(container);
            },
            reclaimTree: () => undefined,
            extract: () => Promise.resolve({ url: '', width: 0, height: 0 }),
            now: () => 0,
        };

        SetAvatarRasterHost(fakeHost);

        try {
            ensureAvatarHitCapture(registry);

            const wrapped = GetAvatarRasterHost();

            expect(wrapped).not.toBe(fakeHost);

            // idempotent: a second ensure keeps the same wrapper
            ensureAvatarHitCapture(registry);
            expect(GetAvatarRasterHost()).toBe(wrapped);

            const frame = wrapped.leaseFrame(4, 4).texture;
            const scratch = wrapped.leaseScratch(4, 4).texture;
            const root = new Container();

            root.addChild(new Sprite(cpuTexture(2, 2, () => 255)));
            wrapped.render(root, frame);

            expect(rendered.length).toBe(1);
            expect(registry.has(frame)).toBe(true);

            // and the tap is gated on leaseFrame: an intermediate that will be sampled
            // or read back is never displayed and never picked, so building a pose mask
            // for it is pure cost (four such renders per composed avatar)
            wrapped.render(root, scratch);

            expect(rendered.length).toBe(2);
            expect(registry.has(scratch)).toBe(false);
        } finally {
            SetAvatarRasterHost(null);
        }
    });
});
