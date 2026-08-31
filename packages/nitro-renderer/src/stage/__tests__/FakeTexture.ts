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
        width: number;
        height: number;
        off: (event: string) => void;
        // pixi's TextureSource.resize; TextureArena.invalidateAll shrinks a lost
        // texture's source through it so an unreachable holder cannot resurrect the
        // full allocation on the next device
        resize: (width: number, height: number, resolution?: number) => void;
        style: null;
        // pixi default (TextureSource.defaultOptions): false
        autoGarbageCollect: boolean;
    };
    destroy: (destroySource?: boolean) => void;
};

export const createFakeTexture = (width: number, height: number): FakeTexture => {
    const texture: FakeTexture = {
        width,
        height,
        destroyed: false,
        source: {
            destroyed: false,
            width,
            height,
            off: () => undefined,
            resize: (nextWidth, nextHeight) => {
                texture.source.width = nextWidth;
                texture.source.height = nextHeight;
            },
            style: null,
            autoGarbageCollect: false,
        },
        // the argument is pixi's `destroySource`, and modelling it is load-bearing:
        // `destroy(false)` detaches this view and leaves the source alive, which is the
        // difference between retiring a lost texture and killing one
        destroy: destroySource => {
            texture.destroyed = true;

            if (destroySource) texture.source.destroyed = true;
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
