<script lang="ts">
    import { untrack } from 'svelte';

    import type { FlashTextRenderer } from '#base/lib/flashText/flashTextRenderer';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { flashLabelStyles } from '#base/theme/skins/flashLabelStyles';

    import type { ChatKind } from '../chat.state.svelte';

    interface Props {
        name: string;
        text: string;
        kind: ChatKind;
        maxWidth: number;
        fontScale: number;
        onresize?: () => void;
    }

    const { name, text, kind, maxWidth, fontScale, onresize }: Props = $props();
    const bodyStyle = $derived(
        kind === 'shout'
            ? flashLabelStyles.u_bold
            : kind === 'whisper'
              ? flashLabelStyles.u_italic
              : flashLabelStyles.u_regular,
    );
    const prefixStyle = $derived(
        kind === 'whisper' ? flashLabelStyles.u_bold_italic : flashLabelStyles.u_bold,
    );
    const prefixText = $derived(name ? `${name}: ` : '');
    let host = $state<HTMLDivElement>();
    let prefixCanvas = $state<HTMLCanvasElement>();
    let bodyCanvas = $state<HTMLCanvasElement>();
    let fonts = $state.raw<{
        face: string;
        prefixFace: string;
        prefix?: FlashTextRenderer;
        body: FlashTextRenderer;
    }>();
    let painted = $state.raw<{ width: number; height: number }>();

    $effect(() => {
        const face = bodyStyle.face;
        const prefixFace = prefixStyle.face;
        const needsPrefix = name.length > 0;
        let active = true;

        void Promise.all([
            loadFlashFont(face),
            needsPrefix ? loadFlashFont(prefixFace) : undefined,
        ])
            .then(([body, prefix]) => {
                if (active && body && (!needsPrefix || prefix)) {
                    fonts = { face, prefixFace, body, prefix: prefix ?? undefined };
                }
            })
            .catch(() => {
                if (active) fonts = undefined;
            });

        return () => {
            active = false;
        };
    });

    const draw = (
        canvas: HTMLCanvasElement,
        bitmap: NonNullable<ReturnType<FlashTextRenderer>>,
    ): boolean => {
        const context = canvas.getContext('2d');
        if (!context) return false;

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const image = context.createImageData(bitmap.width, bitmap.height);
        image.data.set(bitmap.pixels);
        context.putImageData(image, 0, 0);
        return true;
    };

    $effect(() => {
        painted = undefined;
        if (
            !host ||
            !prefixCanvas ||
            !bodyCanvas ||
            fonts?.face !== bodyStyle.face ||
            fonts.prefixFace !== prefixStyle.face
        ) {
            return;
        }

        const css = getComputedStyle(host);
        const read = (property: string, fallback: number) => {
            const value = Number.parseFloat(css.getPropertyValue(property));
            return Number.isFinite(value) ? value : fallback;
        };
        const width = Math.floor(
            maxWidth -
                read('--chat-bubble-pad-l', 32) -
                read('--chat-bubble-pad-r', 12),
        );
        const fontSize = Math.max(
            1,
            Math.round(read('--chat-bubble-font-size', 12) * fontScale),
        );
        const lineHeight = fonts.body.lineHeight(fontSize);
        const colorValue =
            css.getPropertyValue('--chat-bubble-text-color').trim() || '#000000';
        if (width < 8 || !/^#[0-9a-f]{6}$/i.test(colorValue)) return;
        const color = Number.parseInt(colorValue.slice(1), 16);

        try {
            const prefix = name
                ? fonts.prefix?.(prefixText, { ...prefixStyle, fontSize, color })
                : undefined;
            if (name && (!prefix || prefix.textWidth > width)) return;

            const body = fonts.body(
                text,
                { ...bodyStyle, fontSize, color },
                {
                    width: width + 4,
                    lineHeight,
                    firstLineInset: Math.round(prefix?.textWidth ?? 0),
                },
            );
            if (
                !body ||
                !draw(bodyCanvas, body) ||
                (prefix && !draw(prefixCanvas, prefix))
            ) {
                return;
            }

            painted = {
                width: Math.ceil(Math.max(body.textWidth, prefix?.textWidth ?? 0)),
                height: lineHeight * body.lines,
            };
        } catch {
            // Leave the live HTML message visible if the face cannot paint this text.
        }
    });

    $effect(() => {
        // The bubble flow measures at insert and when a bubble's text changes its box.
        void painted;
        untrack(() => onresize?.());
    });
</script>

<div
    bind:this={host}
    class="message-text"
    class:painted={painted !== undefined}
    style:--flash-chat-width={painted ? `${painted.width}px` : undefined}
    style:--flash-chat-height={painted ? `${painted.height}px` : undefined}
>
    <span class="message-fallback">
        {#if name}<b>{prefixText}</b>{/if}{text}
    </span>
    <canvas bind:this={prefixCanvas} aria-hidden="true" hidden={!painted || !name}
    ></canvas>
    <canvas bind:this={bodyCanvas} aria-hidden="true" hidden={!painted}></canvas>
</div>

<style>
    .message-text {
        position: relative;
        width: var(--flash-chat-width, auto);
        height: var(--flash-chat-height, auto);
    }

    .message-text.painted .message-fallback {
        position: absolute;
        inset: 0;
        opacity: 0;
    }

    .message-fallback b {
        font-family: UbuntuBold;
    }

    canvas {
        position: absolute;
        top: 0;
        left: 0;
        max-width: none;
        pointer-events: none;
        image-rendering: pixelated;
    }

    @media (forced-colors: active) {
        .message-text {
            width: auto;
            height: auto;
        }

        .message-text.painted .message-fallback {
            position: static;
            opacity: 1;
        }

        canvas {
            display: none;
        }
    }
</style>
