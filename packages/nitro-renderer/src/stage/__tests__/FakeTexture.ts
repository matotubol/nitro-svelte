import type { Texture } from 'pixi.js';

import type { TextureFactory } from '../gpu/TextureArena';

// minimal stand-in matching the surface TextureArena/TextureLease and
// TextureUtils.destroyTexture touch; no GPU involved
export type FakeTexture = {
    width: number;
    height: number;
    destroyed: boolean;
    source: {
        destroyed: boolean;
        off: (event: string) => void;
        style: null;
        // pixi default (TextureSource.defaultOptions): false
        autoGarbageCollect: boolean;
    };
    destroy: (destroyBase?: boolean) => void;
};

export const createFakeTexture = (width: number, height: number): FakeTexture => {
    const texture: FakeTexture = {
        width,
        height,
        destroyed: false,
        source: {
            destroyed: false,
            off: () => undefined,
            style: null,
            autoGarbageCollect: false,
        },
        destroy: () => {
            texture.destroyed = true;
            texture.source.destroyed = true;
        },
    };

    return texture;
};

export const createFakeFactory = (): {
    factory: TextureFactory;
    created: FakeTexture[];
} => {
    const created: FakeTexture[] = [];

    const factory: TextureFactory = (width, height) => {
        const texture = createFakeTexture(width, height);

        created.push(texture);

        return texture as unknown as Texture;
    };

    return { factory, created };
};
