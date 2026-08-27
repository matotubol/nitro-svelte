import type { Texture } from 'pixi.js';

import type { TextureFactory } from '../gpu/TextureArena';

// minimal stand-in matching the surface TextureArena/TextureLease touch; no GPU involved
export type FakeTexture = {
    width: number;
    height: number;
    destroyed: boolean;
    destroy: (destroyBase?: boolean) => void;
};

export const createFakeTexture = (width: number, height: number): FakeTexture => {
    const texture: FakeTexture = {
        width,
        height,
        destroyed: false,
        destroy: () => {
            texture.destroyed = true;
        },
    };

    return texture;
};

export const createFakeFactory = (): { factory: TextureFactory; created: FakeTexture[] } => {
    const created: FakeTexture[] = [];

    const factory: TextureFactory = (width, height) => {
        const texture = createFakeTexture(width, height);

        created.push(texture);

        return texture as unknown as Texture;
    };

    return { factory, created };
};
