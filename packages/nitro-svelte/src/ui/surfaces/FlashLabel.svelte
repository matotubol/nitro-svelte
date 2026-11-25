<script lang="ts">
    import type { FlashTextRenderer } from '#base/lib/flashText/flashTextRenderer';
    import {
        flashLabelStyles,
        type FlashLabelStyleName,
    } from '#base/theme/skins/flashLabelStyles';

    interface Props {
        text: string;
        inline?: boolean;
        textStyle: FlashLabelStyleName;
        onloadfont: (face: string) => Promise<FlashTextRenderer | null>;
        size?: number;
        color?: number;
        center?: boolean;
        truncate?: boolean;
        /** Line height in pixels for multiline Flash labels. */
        wrap?: number;
        maxLines?: number;
        shadow?: boolean;
        class?: string;
    }

    const {
        text,
        textStyle,
        inline = false,
        onloadfont,
        size,
        color,
        center = false,
        truncate = false,
        wrap,
        maxLines,
        shadow = false,
        class: className,
    }: Props = $props();
    const style = $derived(flashLabelStyles[textStyle]);
    const face = $derived(style.face);
    let loaded = $state.raw<{ face: string; render: FlashTextRenderer }>();
    let canvas = $state<HTMLCanvasElement>();
    let clientWidth = $state(0);
    let clientHeight = $state(0);
    let bitmap = $state.raw<{
        width: number;
        height: number;
        lines: number;
        textWidth: number;
    }>();
    const showBitmap = $derived(
        bitmap !== undefined && (inline || bitmap.width <= clientWidth),
    );

    $effect(() => {
        const requestedFace = face;
        let active = true;

        void onloadfont(requestedFace)
            .then(render => {
                if (active && render) loaded = { face: requestedFace, render };
            })
            .catch(() => {
                if (active) loaded = undefined;
            });

        return () => {
            active = false;
        };
    });

    $effect(() => {
        bitmap = undefined;

        if (!canvas || loaded?.face !== face) return;

        try {
            const rendered = loaded.render(
                text,
                {
                    ...style,
                    fontSize: size ?? style.fontSize,
                    color: color ?? ('color' in style ? style.color : undefined),
                },
                wrap !== undefined || truncate
                    ? { width: clientWidth, lineHeight: wrap, maxLines, center }
                    : undefined,
            );
            if (!rendered) return;

            const context = canvas.getContext('2d');
            if (!context) return;

            const { width, height, pixels, lines } = rendered;
            canvas.width = width;
            canvas.height = height;
            const image = context.createImageData(width, height);
            image.data.set(pixels);
            context.putImageData(image, 0, 0);
            bitmap = { width, height, lines, textWidth: rendered.textWidth };
        } catch {
            // Keep the DOM label if a capture fails to render.
        }
    });
</script>

<span
    class={['flash-label', className]}
    class:inline
    style:width={inline && bitmap ? bitmap.textWidth + 'px' : undefined}
    bind:clientWidth
    bind:clientHeight
    style:min-width={!inline && wrap === undefined && !truncate && bitmap
        ? `${bitmap.width}px`
        : undefined}
    style:--flash-painted-height={wrap !== undefined && bitmap && showBitmap
        ? `${wrap * bitmap.lines}px`
        : undefined}
    style:--flash-line-height={wrap === undefined ? undefined : `${wrap}px`}
    style:--flash-max-lines={maxLines}
>
    <span
        class="label-text"
        class:painted={showBitmap}
        class:truncate
        class:wrapped={wrap !== undefined}
        class:clamped={wrap !== undefined && maxLines !== undefined}>{text}</span
    >
    <canvas
        bind:this={canvas}
        aria-hidden="true"
        hidden={!showBitmap}
        class:shadow
        style:left={bitmap && center
            ? `${Math.floor((clientWidth - bitmap.width) / 2)}px`
            : '0'}
        style:top={bitmap ? `${Math.floor((clientHeight - bitmap.height) / 2)}px` : '0'}
    ></canvas>
</span>

<style>
    .flash-label {
        position: relative;
        display: block;
        min-width: 0;
        height: var(--flash-painted-height, auto);
    }

    .flash-label.inline {
        display: inline-block;
        vertical-align: baseline;
    }

    .inline .label-text {
        white-space: nowrap;
        overflow-wrap: normal;
    }

    .label-text {
        display: block;
    }

    .label-text.truncate {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .label-text.wrapped {
        line-height: var(--flash-line-height);
        overflow-wrap: anywhere;
        white-space: pre-line;
    }

    .label-text.clamped {
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: var(--flash-max-lines);
        line-clamp: var(--flash-max-lines);
    }

    .label-text.painted {
        opacity: 0;
    }

    canvas {
        position: absolute;
        max-width: none;
        pointer-events: none;
        image-rendering: pixelated;
    }

    canvas.shadow {
        filter: drop-shadow(1px 1px 0 #0008);
    }

    @media (forced-colors: active) {
        .flash-label {
            height: auto;
        }

        .label-text.painted {
            opacity: 1;
        }

        canvas {
            display: none;
        }
    }
</style>
