import { NitroLogger } from '@nitrodevco/nitro-api';

import type { FlashTextRenderer } from '#base/lib/flashText/flashTextRenderer';
import { loadCompressedJson } from '#base/runtime/boot/loaders';

const faces = new Map<string, Promise<FlashTextRenderer | null>>();

/** Captures from Nitro React's fonts.nitro and fonts-extended.nitro, packed per face. */
export const loadFlashFont = (face: string): Promise<FlashTextRenderer | null> => {
    const pending = faces.get(face);
    if (pending) return pending;

    const url = `${import.meta.env.BASE_URL}assets/flash/text/${face}.air51.json.gz`;
    const load = Promise.all([
        loadCompressedJson(url),
        import('#base/lib/flashText/flashTextRenderer'),
    ])
        .then(([bundle, { createFlashTextRenderer }]) =>
            createFlashTextRenderer(bundle),
        )
        .catch((error: unknown) => {
            faces.delete(face);
            NitroLogger.warn('Flash fonts', `Could not load ${face}`, error);
            return null;
        });

    faces.set(face, load);
    return load;
};
