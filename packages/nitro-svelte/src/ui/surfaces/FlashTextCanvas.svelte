<script lang="ts">
    import type { FlashTextRenderer } from '#base/lib/flashText/flashTextRenderer';

    const {
        hidden,
        left = 0,
        top = 0,
        shadow = false,
    }: { hidden: boolean; left?: number; top?: number; shadow?: boolean } = $props();
    let viewport: HTMLSpanElement;
    let canvas: HTMLCanvasElement;

    export function paint(
        bitmap: NonNullable<ReturnType<FlashTextRenderer>>,
        rasterScale: number,
    ): boolean {
        const context = canvas.getContext('2d');
        if (!context) return false;

        const { width, height, pixelWidth, pixelHeight, pixels } = bitmap;
        if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
        if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
        viewport.style.width = `${width}px`;
        viewport.style.height = `${height}px`;
        // The AIR mask already includes antialiasing. Present each sample at device
        // size without a second layout-sized bitmap resampling at fractional zoom.
        canvas.style.transform =
            rasterScale === 1 ? 'none' : `scale(${1 / rasterScale})`;

        const image = context.createImageData(pixelWidth, pixelHeight);
        image.data.set(pixels);
        context.putImageData(image, 0, 0);
        return true;
    }
</script>

<span
    bind:this={viewport}
    aria-hidden="true"
    {hidden}
    class:shadow
    style:left="{left}px"
    style:top="{top}px"><canvas bind:this={canvas} {hidden}></canvas></span
>

<style>
    span {
        position: absolute;
        overflow: clip;
        pointer-events: none;
    }
    canvas {
        position: absolute;
        top: 0;
        left: 0;
        max-width: none;
        max-height: none;
        transform-origin: top left;
        image-rendering: pixelated;
    }
    .shadow {
        filter: drop-shadow(1px 1px 0 #0008);
    }
    @media (forced-colors: active) {
        span {
            display: none;
        }
    }
</style>
