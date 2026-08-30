import type { Container, GenerateTextureOptions, TextureSource } from 'pixi.js';
import {
    getCanvasTexture,
    hasCachedCanvasTexture,
    ImageSource,
    Matrix,
    RenderTexture,
    Texture,
} from 'pixi.js';

// the accepted small utils->stage import: eviction ordering must sit in the one
// primitive every texture death routes through (see CLAUDE.md texture-death prose)
import { BatchGroupCacheControl } from '../stage/gpu/BatchGroupCacheControl';
import { RequireRenderer } from './GetRenderer';
import { SubmitTally } from './SubmitTally';
import { TextureDeathAudit } from './TextureDeathAudit';

export class TextureUtils {
    public static generateTexture(options: GenerateTextureOptions | Container) {
        return this.getRenderer().textureGenerator.generateTexture(options);
    }

    // decode without Assets/data-URIs (those cache the base64 string forever); the
    // bitmap stays on source.resource — hitmaps and palette remaps read CPU pixels there
    public static async createPngTexture(
        bytes: ArrayBuffer | Uint8Array,
    ): Promise<Texture> {
        const resource = await createImageBitmap(
            new Blob([bytes as BlobPart], { type: 'image/png' }),
        );

        return new Texture({ source: new ImageSource({ resource }) });
    }

    public static createRenderTexture(width: number, height: number) {
        if (width < 0 || height < 0) return undefined;

        return RenderTexture.create({ width, height });
    }

    public static createAndWriteRenderTexture(
        width: number,
        height: number,
        container: Container,
        transform: Matrix | undefined = undefined,
    ): Texture | undefined {
        const renderTexture = this.createRenderTexture(width, height);

        if (renderTexture) {
            return this.writeToTexture(container, renderTexture, true, transform);
        }

        return renderTexture;
    }

    public static writeToTexture(
        container: Container,
        target: Texture,
        clear: boolean = true,
        transform: Matrix | undefined = undefined,
    ): Texture {
        if (container && target) {
            SubmitTally.note();
            this.getRenderer().render({
                container,
                target,
                clear,
                transform,
            });
        }

        return target;
    }

    public static renderToCanvas(
        container: Container,
        canvas: HTMLCanvasElement,
        clear: boolean = true,
    ): Texture {
        // `transparent` defaults to false, which makes the WebGPU adaptor composite the
        // canvas with alphaMode 'opaque' - every cleared pixel then reads back as black
        // instead of showing the page through it. Preview canvases are drawn over UI, so
        // they have to opt in. Cached per canvas, so this only applies on first render.
        const target = getCanvasTexture(canvas, { transparent: true });
        const width = Math.max(1, canvas.width);
        const height = Math.max(1, canvas.height);

        if (
            target.source.pixelWidth !== width ||
            target.source.pixelHeight !== height
        ) {
            target.source.resize(width, height, 1);
        }

        return this.writeToTexture(container, target, clear);
    }

    public static releaseCanvas(canvas: HTMLCanvasElement): void {
        if (!hasCachedCanvasTexture(canvas)) return;

        this.destroyTexture(getCanvasTexture(canvas));
    }

    // The ONE way a texture dies while a renderer lives (see CLAUDE.md "pixi facts").
    // Cached batch BindGroups hold a 'change' listener on each member source and
    // style — that listener chain is pixi's ONLY self-repair channel ('change' ->
    // group re-key -> cache miss -> loud fail-fast on a destroyed member) and is
    // never severed here. Instead the dying source's cached groups are genuinely
    // destroyed FIRST (evictBySource), which makes a sanctioned death warn-free and
    // leaves any remaining "[BindGroup] ... destroyed while still bound to a shader"
    // warn a TRUE positive for the destroy-while-displayed bug class. Every death is
    // recorded in the TextureDeathAudit ring, and in dev the displayed-probe names
    // the sprite-record owner of a texture dying while still on screen.
    // TextureDestroy.test.ts pins the fix against pixi upgrades.
    public static destroyTexture(texture: Texture | undefined | null): void {
        if (!texture || texture.destroyed) return;

        BatchGroupCacheControl.evictBySource(texture.source);
        TextureDeathAudit.record(texture.source);
        TextureDeathAudit.probeDisplayed(texture);
        texture.destroy(true);
    }

    public static destroySource(source: TextureSource | undefined | null): void {
        if (!source || source.destroyed) return;

        BatchGroupCacheControl.evictBySource(source);
        TextureDeathAudit.record(source);
        source.destroy();
    }

    public static makeWhiteTransparent(texture: Texture) {
        if (!texture) return texture;

        const frame = texture.frame;
        const canvas = document.createElement('canvas');

        canvas.width = frame.width;
        canvas.height = frame.height;

        const ctx = canvas.getContext('2d');

        if (!ctx) return texture;

        ctx.drawImage(
            texture.source.resource,
            frame.x,
            frame.y,
            frame.width,
            frame.height,
            0,
            0,
            frame.width,
            frame.height,
        );

        const imageData = ctx.getImageData(0, 0, frame.width, frame.height);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
            const r = data[i],
                g = data[i + 1],
                b = data[i + 2];
            const luminance = (r + g + b) / 3;

            data[i + 3] = 255 - luminance;
        }

        ctx.putImageData(imageData, 0, 0);

        // skipCache: pixi's global Cache keys by the canvas object, and this canvas is
        // freshly created per call — cached entries would accumulate and outlive owners
        return Texture.from(canvas, true);
    }

    public static getRenderer() {
        return RequireRenderer();
    }
}
