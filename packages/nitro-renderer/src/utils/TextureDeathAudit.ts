import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Texture, TextureSource } from 'pixi.js';

// vite injects import.meta.env; plain node lacks it, so the probe defaults loud (dev)
const IS_DEV = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV ?? true;

type DeathRecord = { uid: number; label: string; stack: string };

// bound (leak rule 4): fixed 64-slot ring — the write index wraps and older
// records are overwritten, so the audit can never grow past RING_SIZE entries
const RING_SIZE = 64;

const ring: (DeathRecord | undefined)[] = new Array<DeathRecord | undefined>(RING_SIZE);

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
            uid: source.uid,
            label: typeof source.label === 'string' ? source.label : '',
            stack: new Error().stack ?? '',
        };
        next = (next + 1) % RING_SIZE;
    },

    // dev-only, consulted by TextureUtils.destroyTexture before the destroy runs;
    // the probe (registered by NitroStage) walks the active rooms' sprite records
    probeDisplayed(texture: Texture): void {
        if (!IS_DEV || !displayedProbe) return;

        const owner = displayedProbe(texture);

        if (owner === undefined) return;

        NitroLogger.error(
            `TextureDeathAudit: destroying texture uid=${texture.source.uid} ` +
                `while still displayed by ${owner}`,
        );
    },

    setDisplayedProbe(
        probe: ((texture: Texture) => string | undefined) | undefined,
    ): void {
        displayedProbe = probe;
    },

    // newest first; empty string when nothing died yet
    dump(): string {
        const lines: string[] = [];

        for (let i = 0; i < RING_SIZE; i++) {
            const record = ring[(next - 1 - i + RING_SIZE * 2) % RING_SIZE];

            if (!record) break;

            lines.push(`uid=${record.uid} label='${record.label}'\n${record.stack}`);
        }

        return lines.join('\n---\n');
    },
};
