<script lang="ts">
    import { displayDensity } from '#base/lib/displayDensity';
    import type {
        FlashTextRenderer,
        FlashLabelFormat,
    } from '#base/lib/flashText/flashTextRenderer';
    import {
        flashLabelFallbackFont,
        flashLabelStyles,
        type FlashLabelStyleName,
    } from '#base/theme/skins/flashLabelStyles';
    import FlashTextCanvas from './FlashTextCanvas.svelte';

    interface Props {
        text: string;
        inline?: boolean;
        /** Keep both two-pixel TextField gutters and its native line height when the field itself is positioned. */
        autoSizeField?: boolean;
        /** Paint from the XML TextField's top edge, preserving its captured glyph gutters. */
        topAligned?: boolean;
        textStyle: FlashLabelStyleName;
        format?: Partial<FlashLabelFormat>;
        fontFace?: string;
        onloadfont: (face: string) => Promise<FlashTextRenderer | null>;
        size?: number;
        color?: number;
        center?: boolean;
        truncate?: boolean;
        /** Line height in pixels for multiline Flash labels. */
        wrap?: number | 'font';
        leading?: number;
        maxLines?: number;
        shadow?: boolean;
        class?: string;
    }

    const {
        text,
        textStyle,
        format,
        fontFace,
        inline = false,
        autoSizeField = false,
        topAligned = false,
        onloadfont,
        size,
        color,
        center = false,
        truncate = false,
        wrap: requestedWrap,
        leading = 0,
        maxLines,
        shadow = false,
        class: className,
    }: Props = $props();
    const style = $derived(flashLabelStyles[textStyle]);
    const face = $derived(fontFace ?? style.face);
    const resolvedFormat: FlashLabelFormat = $derived({
        ...style,
        ...format,
        fontSize: size ?? format?.fontSize ?? style.fontSize,
        color: color ?? format?.color ?? ('color' in style ? style.color : 0),
    });
    let loaded = $state.raw<{ face: string; render: FlashTextRenderer }>();
    const wrap = $derived(
        requestedWrap === 'font'
            ? (loaded?.render.lineHeight(size ?? style.fontSize) ??
                  size ??
                  style.fontSize) + leading
            : requestedWrap,
    );
    let canvas = $state.raw<ReturnType<typeof FlashTextCanvas>>();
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
            const rasterScale = displayDensity();
            const rendered = loaded.render(
                text,
                resolvedFormat,
                wrap !== undefined || truncate
                    ? { width: clientWidth, lineHeight: wrap, maxLines, center }
                    : undefined,
                rasterScale,
            );
            if (!rendered || !canvas.paint(rendered, rasterScale)) return;

            const { width, height, lines, textWidth } = rendered;
            bitmap = { width, height, lines, textWidth };
        } catch {
            // Keep the DOM label if a capture fails to render.
        }
    });
</script>

<span
    class={['flash-label', className]}
    class:inline
    style:font-size={format ? (size ?? style.fontSize) + 'px' : undefined}
    style:letter-spacing={format?.letterSpacing === undefined
        ? undefined
        : format.letterSpacing + 'px'}
    style:font-weight={format ? (face.includes('bold') ? 'bold' : 'normal') : undefined}
    style:font-style={format ? (format.italic ? 'italic' : 'normal') : undefined}
    style:font-family={format
        ? face.startsWith('volter')
            ? 'Goldfish, monospace'
            : 'Ubuntu, sans-serif'
        : undefined}
    style:width={inline && bitmap
        ? (autoSizeField ? Math.floor(bitmap.textWidth + 4) : bitmap.textWidth) + 'px'
        : undefined}
    style:height={inline && autoSizeField && bitmap ? bitmap.height + 'px' : undefined}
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
        style:--fallback-font={flashLabelFallbackFont(face, resolvedFormat)}
        style:--fallback-tracking={resolvedFormat.letterSpacing === undefined
            ? undefined
            : `${resolvedFormat.letterSpacing}px`}
        style:color={'#' + (resolvedFormat.color ?? 0).toString(16).padStart(6, '0')}
        style:text-decoration={resolvedFormat.underline ? 'underline' : undefined}
        style:text-align={center ? 'center' : undefined}
        class:painted={showBitmap}
        class:truncate
        class:wrapped={wrap !== undefined}
        class:clamped={wrap !== undefined && maxLines !== undefined}>{text}</span
    >
    <FlashTextCanvas
        bind:this={canvas}
        hidden={!showBitmap}
        {shadow}
        left={bitmap && center ? Math.floor((clientWidth - bitmap.width) / 2) : 0}
        top={bitmap && !topAligned ? Math.floor((clientHeight - bitmap.height) / 2) : 0}
    />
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
        font: var(--fallback-font);
        font-synthesis: none;
        line-height: inherit;
        letter-spacing: var(--fallback-tracking, inherit);
    }

    @media (forced-colors: none) {
        /* When the bitmap is visible, the transparent node only measures the host. */
        .label-text.painted {
            font: inherit;
            letter-spacing: inherit;
        }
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

    @media (forced-colors: active) {
        .flash-label {
            height: auto;
        }

        .label-text.painted {
            opacity: 1;
        }
    }
</style>
