import type {
    Container,
    ExtractImageOptions,
    ExtractOptions,
    GenerateTextureOptions,
    TextureSource,
} from 'pixi.js';
import {
    getCanvasTexture,
    hasCachedCanvasTexture,
    ImageSource,
    Matrix,
    RenderTexture,
    Texture,
} from 'pixi.js';

import { GetRenderer } from './GetRenderer';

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

    public static async generateImage(
        options: ExtractImageOptions | Container | Texture,
    ) {
        return this.getExtractor().image(options);
    }

    public static async generateImageUrl(
        options: ExtractImageOptions | Container | Texture,
    ) {
        return this.getExtractor().base64(options);
    }

    public static generateCanvas(options: ExtractOptions | Container | Texture) {
        return this.getExtractor().canvas(options);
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
        if (container && target)
            this.getRenderer().render({
                container,
                target,
                clear,
                transform,
            });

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

    // The ONE way a texture dies while a renderer lives (see CLAUDE.md "pixi facts"):
    // the WebGPU batcher parks every batched source+style in cached BindGroups that
    // are never evicted, each keeping a 'change' listener for the page's life.
    // destroy() emits 'change' with destroyed=true, so a raw destroy of anything that
    // ever rendered makes every such group warn "[BindGroup] ... destroyed while
    // still bound to a shader". Bind groups are the only 'change' subscribers left on
    // a dying source and style, so dropping that channel first silences exactly them;
    // every 'destroy'-keyed teardown (managed-texture hashes, GPU data, caller
    // listeners) still runs. TextureDestroy.test.ts pins this against pixi upgrades.
    public static destroyTexture(texture: Texture | undefined | null): void {
        if (!texture || texture.destroyed) return;

        this.detachBindGroupListeners(texture.source);
        texture.destroy(true);
    }

    public static destroySource(source: TextureSource | undefined | null): void {
        if (!source || source.destroyed) return;

        this.detachBindGroupListeners(source);
        source.destroy();
    }

    private static detachBindGroupListeners(source: TextureSource): void {
        source.off('change');

        // mirror of the ownership branch inside TextureSource.destroy(): a shared
        // style survives the destroy, and its live listeners must survive with it
        const ownsStyle =
            (source as unknown as { _ownsStyle?: boolean })._ownsStyle ?? true;

        if (ownsStyle) source.style?.off('change');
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
        return GetRenderer();
    }

    public static getExtractor() {
        return this.getRenderer().extract;
    }
}
