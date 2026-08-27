import type { IGraphicAssetPalette } from '@nitrodevco/nitro-api';
import { Texture } from 'pixi.js';

export class GraphicAssetPalette implements IGraphicAssetPalette {
    private _palette: [number, number, number][];
    private _primaryColor: number;
    private _secondaryColor: number;

    constructor(palette: [number, number, number][], primaryColor: number, secondaryColor: number) {
        this._palette = palette;

        while (this._palette.length < 256) this._palette.push([0, 0, 0]);

        this._primaryColor = primaryColor;
        this._secondaryColor = secondaryColor;
    }

    public applyPalette(texture: Texture): Texture {
        // CPU-only recolor of the frame rect; a GPU readback would copy the whole atlas
        // and generateCanvas returns a webgpu-context canvas that 2d can't reuse
        const source = texture.source;
        const resource = (source as unknown as { resource?: unknown }).resource;

        if (!resource) return texture;

        const resolution = source.resolution;
        const frame = texture.frame;
        const width = Math.max(1, Math.round(frame.width * resolution));
        const height = Math.max(1, Math.round(frame.height * resolution));

        try {
            const canvas = new OffscreenCanvas(width, height);
            const ctx = canvas.getContext('2d', { willReadFrequently: true });

            if (!ctx) return texture;

            ctx.drawImage(
                resource as CanvasImageSource,
                Math.round(frame.x * resolution),
                Math.round(frame.y * resolution),
                width,
                height,
                0,
                0,
                width,
                height,
            );

            const imageData = ctx.getImageData(0, 0, width, height);

            this.remapPixels(imageData.data);
            ctx.putImageData(imageData, 0, 0);

            // skipCache: the collection owns this texture via disposeAsset
            return Texture.from(canvas, true);
        } catch {
            return texture;
        }
    }

    // green channel indexes the palette; alpha is preserved
    public remapPixels(data: Uint8ClampedArray): void {
        for (let i = 0; i < data.length; i += 4) {
            const color = this._palette[data[i + 1]] ?? [0, 0, 0];

            data[i] = color[0];
            data[i + 1] = color[1];
            data[i + 2] = color[2];
        }
    }

    public get primaryColor(): number {
        return this._primaryColor;
    }

    public get secondaryColor(): number {
        return this._secondaryColor;
    }
}
