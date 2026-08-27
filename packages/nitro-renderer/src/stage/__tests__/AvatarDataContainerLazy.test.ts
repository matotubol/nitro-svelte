import type { IAssetAnimationAvatar } from '@nitrodevco/nitro-api';
import { describe, expect, it, vi } from 'vitest';

// AdjustmentFilter needs a GPU context; the spy proves parse never touches it
const spy = vi.hoisted(() => ({ constructed: 0 }));

vi.mock('pixi-filters', () => ({
    AdjustmentFilter: class {
        constructor(public options: unknown) {
            spy.constructed++;
        }
    },
}));

import { AvatarDataContainer } from '../../avatar/animation/AvatarDataContainer';

const DATA: IAssetAnimationAvatar = { ink: 37, background: '#112233', foreground: '#445566' } as IAssetAnimationAvatar;

describe('AvatarDataContainer lazy colorTransform', () => {
    it('parses headless without constructing the filter', () => {
        const before = spy.constructed;
        const container = new AvatarDataContainer(DATA);

        expect(spy.constructed).toBe(before);
        expect(container.ink).toBe(37);
        expect(container.paletteIsGrayscale).toBe(false);
        expect(container.reds?.length).toBe(256);
        expect(container.alphas?.length).toBe(256);
    });

    it('constructs the filter on first access and caches it', () => {
        const container = new AvatarDataContainer(DATA);
        const before = spy.constructed;

        const filter = container.colorTransform;

        expect(spy.constructed).toBe(before + 1);
        expect(container.colorTransform).toBe(filter);
        expect(spy.constructed).toBe(before + 1);
    });
});
