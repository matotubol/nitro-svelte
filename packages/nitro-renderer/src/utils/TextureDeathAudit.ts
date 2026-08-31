import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Texture, TextureSource } from 'pixi.js';

import { IS_DEV } from './IsDev';

// `srcUid`, never `uid`: every number this file stores is a TextureSOURCE uid, and pixi
// gives `uid('texture')` and `uid('textureSource')` separate counters both starting at 0
// (utils/data/uid.mjs), so the two namespaces alias numerically. Under the atlas they
// sit one property apart on every object the audit names — a slot's own Texture uid and
// its page's source uid — so a bare `uid=41` in a post-mortem is ambiguous between two
// different objects, which is the one thing this instrument exists to disambiguate.
type DeathRecord = { srcUid: number; label: string; stack: string };

// bound (leak rule 4): fixed 64-slot ring — the write index wraps and older
// records are overwritten, so the audit can never grow past RING_SIZE entries
const RING_SIZE = 64;

const ring: (DeathRecord | undefined)[] = new Array<DeathRecord | undefined>(RING_SIZE);

// bound (leak rule 4): at most SLOT_SOURCE_LIMIT page sources are aggregated, and a new
// source arriving at the limit clears the map wholesale — the window restarts rather
// than growing. Live pages are capped at AtlasArena's MAX_PAGES (10) per device
// generation, and a restart mints fresh sources with fresh uids, so 32 spans several
// generations before the window rolls.
const SLOT_SOURCE_LIMIT = 32;

const slotDeaths = new Map<number, { label: string; count: number }>();

let next = 0;
let displayedProbe: ((texture: Texture) => string | undefined) | undefined = undefined;

// Post-mortem trail for the destroy-while-displayed bug class. TextureUtils records
// every sanctioned death here; NitroStage dumps the ring when either downstream
// symptom surfaces (a WebGPU validation error, or pixi's '[BindGroup] ... destroyed
// while still bound to a shader' warn), and the dev-only displayed-probe names the
// owner BEFORE the destroy runs when the dying texture is still referenced by a
// live sprite record — the locator for triggers the point fixes have not found yet.
export const TextureDeathAudit = {
    record(source: TextureSource): void {
        ring[next] = {
            srcUid: source.uid,
            label: typeof source.label === 'string' ? source.label : '',
            stack: new Error().stack ?? '',
        };
        next = (next + 1) % RING_SIZE;
    },

    // AtlasArena slot deaths, which are the most frequent texture death in the process
    // once the atlas is live — one per lease release. They must NOT go through `record`:
    // 64 of them wrap the ring in ~0.1 s at the measured churn, so the dump would hold
    // one repeated page uid and none of the real deaths it exists to preserve. One entry
    // per page source with a running count instead — enough to answer "were slots dying
    // here, and on which page", which is what the ring could never have answered anyway.
    // Aggregating by uid is per-generation for free: a device restart mints new pages.
    recordSlotDeath(source: TextureSource): void {
        const existing = slotDeaths.get(source.uid);

        if (existing) {
            existing.count++;

            return;
        }

        if (slotDeaths.size >= SLOT_SOURCE_LIMIT) slotDeaths.clear();

        slotDeaths.set(source.uid, {
            label: typeof source.label === 'string' ? source.label : '',
            count: 1,
        });
    },

    // dev-only, consulted by TextureUtils.destroyTexture before it decides anything —
    // including before the atlas-slot refusal, so a slot reaching that call still names
    // its owner; the probe (registered by NitroStage) walks the active rooms' sprite
    // records
    probeDisplayed(texture: Texture): void {
        if (!IS_DEV || !displayedProbe) return;

        const owner = displayedProbe(texture);

        if (owner === undefined) return;

        // both uids: on a page the source names ~315 unrelated frames, so the Texture
        // uid is the only one that identifies the object the probe just matched
        NitroLogger.error(
            `TextureDeathAudit: destroying texture uid=${texture.uid} ` +
                `srcUid=${texture.source.uid} while still displayed by ${owner}`,
        );
    },

    setDisplayedProbe(
        probe: ((texture: Texture) => string | undefined) | undefined,
    ): void {
        displayedProbe = probe;
    },

    // aggregated slot deaths first, then the ring newest first; empty string when
    // nothing died yet
    dump(): string {
        const lines: string[] = [];

        for (const [srcUid, slot] of slotDeaths)
            lines.push(
                `atlas slots srcUid=${srcUid} label='${slot.label}' count=${slot.count}`,
            );

        for (let i = 0; i < RING_SIZE; i++) {
            const record = ring[(next - 1 - i + RING_SIZE * 2) % RING_SIZE];

            if (!record) break;

            lines.push(
                `srcUid=${record.srcUid} label='${record.label}'\n${record.stack}`,
            );
        }

        return lines.join('\n---\n');
    },
};
