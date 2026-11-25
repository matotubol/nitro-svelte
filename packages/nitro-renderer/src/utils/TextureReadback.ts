import type { ExtractedImage } from '@nitrodevco/nitro-api';
import type { Renderer, Texture, TextureSource } from 'pixi.js';
import { DOMAdapter } from 'pixi.js';

import { SubmitTally } from './SubmitTally';

/*
 * The ONE way pixels leave the GPU. Pixi's extract
 * surface (extract.image/base64/canvas/pixels, texture.generateCanvas/getPixels on
 * WebGPU) configures a NEW WebGPU canvas context per call and abandons it to the JS
 * GC, which cannot see the swap-chain + descriptor cost behind the tiny JS object —
 * sustained extraction exhausts the D3D12 descriptor heap and takes the device down,
 * and the uncollected canvases then make every requestDevice retry fail too. This
 * file reads pixels with a mapped buffer copy (WebGPU) or pixi's plain readPixels
 * path (WebGL), and encodes through one module-owned reusable canvas.
 */

export type ReadbackPixels = {
    // tightly packed, UNpremultiplied RGBA
    pixels: Uint8ClampedArray;
    width: number;
    height: number;
};

// WebGPU constants; @webgpu/types are not ambient in this tsconfig, so the device
// surface below is structural and the two bit flags are spelled out (spec-fixed).
const GPU_MAP_READ = 0x0001;
const GPU_BUFFER_USAGE_MAP_READ = 0x0001;
const GPU_BUFFER_USAGE_COPY_DST = 0x0008;
// copyTextureToBuffer requires bytesPerRow % 256 === 0
const GPU_ROW_ALIGNMENT = 256;

type GpuBufferLike = {
    mapAsync(mode: number): Promise<undefined>;
    getMappedRange(): ArrayBuffer;
    unmap(): void;
    destroy(): void;
};

type GpuCommandEncoderLike = {
    copyTextureToBuffer(
        source: { texture: unknown; origin: { x: number; y: number } },
        destination: {
            buffer: GpuBufferLike;
            bytesPerRow: number;
            rowsPerImage: number;
        },
        copySize: { width: number; height: number; depthOrArrayLayers: number },
    ): void;
    finish(): unknown;
};

type GpuDeviceLike = {
    createBuffer(descriptor: { size: number; usage: number }): GpuBufferLike;
    createCommandEncoder(): GpuCommandEncoderLike;
    queue: { submit(commandBuffers: unknown[]): void };
};

type GpuTextureAccess = {
    getGpuSource(source: TextureSource): unknown;
    getPixels(texture: Texture): {
        pixels: Uint8ClampedArray | Uint8Array;
        width: number;
        height: number;
    };
};

export const alignedBytesPerRow = (width: number): number =>
    Math.ceil((width * 4) / GPU_ROW_ALIGNMENT) * GPU_ROW_ALIGNMENT;

// row-padded (and possibly BGRA) mapped bytes -> tight unpremultiplied RGBA. Pure; the
// readback tests pin the padding math and the alpha rounding.
export const unpackReadbackRows = (
    mapped: Uint8Array,
    width: number,
    height: number,
    bytesPerRow: number,
    bgra: boolean,
): Uint8ClampedArray => {
    const out = new Uint8ClampedArray(width * height * 4);

    for (let y = 0; y < height; y++) {
        const rowStart = y * bytesPerRow;
        const outStart = y * width * 4;

        for (let x = 0; x < width; x++) {
            const src = rowStart + x * 4;
            const dst = outStart + x * 4;
            const alpha = mapped[src + 3];

            if (!alpha) continue;

            const r = mapped[src + (bgra ? 2 : 0)];
            const g = mapped[src + 1];
            const b = mapped[src + (bgra ? 0 : 2)];

            // render targets hold premultiplied color; image consumers need straight
            out[dst] = Math.min(255, Math.round((r * 255) / alpha));
            out[dst + 1] = Math.min(255, Math.round((g * 255) / alpha));
            out[dst + 2] = Math.min(255, Math.round((b * 255) / alpha));
            out[dst + 3] = alpha;
        }
    }

    return out;
};

export const unpremultiplyInPlace = (pixels: Uint8ClampedArray): Uint8ClampedArray => {
    for (let i = 0; i < pixels.length; i += 4) {
        const alpha = pixels[i + 3];

        if (!alpha || alpha === 255) continue;

        pixels[i] = Math.min(255, Math.round((pixels[i] * 255) / alpha));
        pixels[i + 1] = Math.min(255, Math.round((pixels[i + 1] * 255) / alpha));
        pixels[i + 2] = Math.min(255, Math.round((pixels[i + 2] * 255) / alpha));
    }

    return pixels;
};

/** Flash's 3 × 3 sharpen at strength 8. Keep the coverage from the smooth reduction. */
export const sharpenReducedPixels = ({
    pixels,
    width,
    height,
}: ReadbackPixels): ReadbackPixels => {
    const sharpened = new Uint8ClampedArray(pixels.length);
    const neighborWeight = -0.08;
    const centerWeight = 1 - 8 * neighborWeight;
    const sample = (x: number, y: number, channel: number) => {
        const cx = Math.max(0, Math.min(width - 1, x));
        const cy = Math.max(0, Math.min(height - 1, y));
        return pixels[(cy * width + cx) * 4 + channel];
    };

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const index = (y * width + x) * 4;
            for (let channel = 0; channel < 3; channel++) {
                const top =
                    sample(x - 1, y - 1, channel) +
                    sample(x, y - 1, channel) +
                    sample(x + 1, y - 1, channel);
                const sides = sample(x - 1, y, channel) + sample(x + 1, y, channel);
                const bottom =
                    sample(x - 1, y + 1, channel) +
                    sample(x, y + 1, channel) +
                    sample(x + 1, y + 1, channel);
                const value =
                    pixels[index + channel] * centerWeight +
                    top * neighborWeight +
                    sides * neighborWeight +
                    bottom * neighborWeight;
                sharpened[index + channel] = Math.round(value);
            }
            sharpened[index + 3] = pixels[index + 3];
        }
    }

    return { pixels: sharpened, width, height };
};

export class TextureReadback {
    // frame-rect readback matching GL semantics (WebGPU pixi copies the whole source;
    // the GL path is the correct one and both backends follow it here). The backend
    // split keys on device presence, not RendererType: a numeric-enum comparison trips
    // either no-unsafe-enum-comparison or no-unnecessary-type-assertion, and the
    // device is what the copy actually needs.
    public static async readTexturePixels(
        renderer: Renderer,
        texture: Texture,
    ): Promise<ReadbackPixels> {
        const source = texture.source;

        if (!source || source.destroyed)
            throw new Error('TextureReadback: source destroyed');

        const device = (renderer as unknown as { gpu?: { device?: GpuDeviceLike } }).gpu
            ?.device;

        if (!device) {
            const result = (renderer.texture as unknown as GpuTextureAccess).getPixels(
                texture,
            );
            const pixels =
                result.pixels instanceof Uint8ClampedArray
                    ? result.pixels
                    : new Uint8ClampedArray(
                          result.pixels.buffer,
                          result.pixels.byteOffset,
                          result.pixels.byteLength,
                      );

            // pixi's GL readback returns premultiplied bytes (its unpremultiply is
            // compiled out); straighten so both backends agree
            return {
                pixels: unpremultiplyInPlace(pixels),
                width: result.width,
                height: result.height,
            };
        }

        const resolution = source.resolution;
        const frame = texture.frame;
        const x = Math.max(0, Math.round(frame.x * resolution));
        const y = Math.max(0, Math.round(frame.y * resolution));
        const width = Math.max(
            1,
            Math.min(Math.round(frame.width * resolution), source.pixelWidth - x),
        );
        const height = Math.max(
            1,
            Math.min(Math.round(frame.height * resolution), source.pixelHeight - y),
        );
        const bytesPerRow = alignedBytesPerRow(width);
        const gpuTexture = (
            renderer.texture as unknown as GpuTextureAccess
        ).getGpuSource(source);
        const buffer = device.createBuffer({
            size: bytesPerRow * height,
            usage: GPU_BUFFER_USAGE_MAP_READ | GPU_BUFFER_USAGE_COPY_DST,
        });

        try {
            const encoder = device.createCommandEncoder();

            encoder.copyTextureToBuffer(
                { texture: gpuTexture, origin: { x, y } },
                { buffer, bytesPerRow, rowsPerImage: height },
                { width, height, depthOrArrayLayers: 1 },
            );
            SubmitTally.note();
            device.queue.submit([encoder.finish()]);

            await buffer.mapAsync(GPU_MAP_READ);

            const mapped = new Uint8Array(buffer.getMappedRange());
            const pixels = unpackReadbackRows(
                mapped,
                width,
                height,
                bytesPerRow,
                source.format === 'bgra8unorm',
            );

            buffer.unmap();

            return { pixels, width, height };
        } finally {
            buffer.destroy();
        }
    }

    public static async encodeImageUrl(read: ReadbackPixels): Promise<ExtractedImage> {
        const { context } = this.encodeSurface(read.width, read.height);
        const imageData = context.createImageData(read.width, read.height);

        imageData.data.set(read.pixels);
        context.putImageData(imageData, 0, 0);

        return {
            url: await this.canvasToDataUrl(),
            width: read.width,
            height: read.height,
        };
    }

    public static async readTextureImage(
        renderer: Renderer,
        texture: Texture,
        reductionScale?: number,
    ): Promise<ExtractedImage> {
        const read = await this.readTexturePixels(renderer, texture);

        return this.encodeImageUrl(
            reductionScale === undefined
                ? read
                : this.reduceImage(read, reductionScale),
        );
    }

    private static _reductionSource: HTMLCanvasElement | OffscreenCanvas | undefined;

    private static reduceImage(read: ReadbackPixels, scale: number): ReadbackPixels {
        const source = (this._reductionSource ??=
            typeof document === 'undefined'
                ? new OffscreenCanvas(read.width, read.height)
                : document.createElement('canvas'));
        if (source.width !== read.width) source.width = read.width;
        if (source.height !== read.height) source.height = read.height;

        const original = source.getContext('2d');
        if (!original)
            throw new Error('TextureReadback: 2d reduction context unavailable');
        const image = original.createImageData(read.width, read.height);
        image.data.set(read.pixels);
        original.putImageData(image, 0, 0);

        const width = Math.max(1, Math.ceil(read.width * scale));
        const height = Math.max(1, Math.ceil(read.height * scale));
        const { context } = this.encodeSurface(width, height);
        context.clearRect(0, 0, width, height);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(source, 0, 0, width, height);

        return sharpenReducedPixels({
            pixels: context.getImageData(0, 0, width, height).data,
            width,
            height,
        });
    }

    // ONE reusable encode canvas for the page: resized per call, never abandoned. The
    // canvas must be EXACT-size (a pooled larger canvas would encode its padding).
    private static _canvas: ReturnType<
        ReturnType<typeof DOMAdapter.get>['createCanvas']
    > | null = null;
    private static _context: CanvasRenderingContext2D | null = null;

    private static encodeSurface(
        width: number,
        height: number,
    ): { context: CanvasRenderingContext2D } {
        if (!this._canvas) {
            this._canvas = DOMAdapter.get().createCanvas();
            this._context = this._canvas.getContext(
                '2d',
            ) as CanvasRenderingContext2D | null;
        }

        if (!this._context) throw new Error('TextureReadback: 2d context unavailable');

        if (this._canvas.width !== width || this._canvas.height !== height) {
            this._canvas.width = width;
            this._canvas.height = height;
        }

        return { context: this._context };
    }

    // same capability dance as pixi's base64 (toBlob / toDataURL / convertToBlob), so
    // every environment the old extract worked in keeps working
    private static canvasToDataUrl(): Promise<string> {
        const canvas = this._canvas as unknown as {
            toBlob?: (cb: (blob: Blob | null) => void, type?: string) => void;
            toDataURL?: (type?: string) => string;
            convertToBlob?: (options?: { type?: string }) => Promise<Blob>;
        };

        if (canvas.toBlob !== undefined) {
            return new Promise((resolve, reject) => {
                canvas.toBlob!(blob => {
                    if (!blob) {
                        reject(new Error('TextureReadback: toBlob failed'));

                        return;
                    }

                    this.blobToDataUrl(blob).then(resolve, reject);
                }, 'image/png');
            });
        }

        if (canvas.toDataURL !== undefined)
            return Promise.resolve(canvas.toDataURL('image/png'));

        if (canvas.convertToBlob !== undefined) {
            return canvas
                .convertToBlob({ type: 'image/png' })
                .then(blob => this.blobToDataUrl(blob));
        }

        return Promise.reject(
            new Error('TextureReadback: no canvas encode capability'),
        );
    }

    private static blobToDataUrl(blob: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () =>
                reject(reader.error ?? new Error('TextureReadback: blob read failed'));
            reader.readAsDataURL(blob);
        });
    }
}
