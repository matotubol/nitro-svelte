<script lang="ts">
    import type { AvatarGenderType } from '@nitrodevco/nitro-api';
    import { NitroLogger } from '@nitrodevco/nitro-api';

    import { boot } from '#base/runtime/boot/boot.svelte';
    import { resizedLayoutPosition, type LayoutRegion } from '#base/ui/layout/layout';

    import type { AvatarCrop } from './avatarImagery';
    import { avatarImagery, avatarPartImagery } from './avatarImagery';

    type Props = {
        figure: string;
        gender: AvatarGenderType;
        headOnly?: boolean;
        direction?: number;
        scale?: number;
        crop?: AvatarCrop;
        effectId?: number;
        offsetY?: number;
        placeholder?: string;
        /** Fixed bitmap wrapper; align copied pixels as the source client does. */
        frame?: { width: number; height: number };
        /** XML avatar widgets resize to the rendered bitmap, retaining their layout anchors. */
        resizeFrom?: LayoutRegion & { params: number };
    };

    const {
        figure,
        gender,
        headOnly = false,
        direction = 0,
        scale = 1,
        crop = 'avatar',
        effectId = 0,
        offsetY,
        placeholder,
        frame,
        resizeFrom,
    }: Props = $props();

    const backgroundOffsetY = $derived(offsetY ?? (crop === 'avatar' ? -8 : 0));

    let rendered = $state.raw<
        { width: number; height: number; url: string } | undefined
    >(undefined);

    const width = $derived(
        frame?.width ?? rendered?.width ?? resizeFrom?.width ?? (placeholder ? 50 : 0),
    );
    const height = $derived(
        frame?.height ??
            rendered?.height ??
            resizeFrom?.height ??
            (placeholder ? 50 : 0),
    );
    const position = $derived(
        resizeFrom && resizedLayoutPosition(resizeFrom, width, height),
    );

    /*
     * The imagery cache composes each figure|crop key ONCE for the whole client; a
     * chat room's worth of bubbles resolves from the same entry. The request object
     * captures every prop synchronously, so all of them stay tracked dependencies.
     */
    $effect(() => {
        const request = {
            figure,
            gender,
            headOnly,
            direction,
            scale,
            crop,
            effect: effectId,
        };
        // avatar assets stream in after the socket connects; asking earlier only
        // yields a placeholder figure
        const isReady = boot.isAvatarReady;

        if (!request.figure) {
            rendered = undefined;

            return;
        }

        if (!isReady) return;

        const controller = new AbortController();

        (crop === 'part' ? avatarPartImagery : avatarImagery)
            .load(request)
            .then(image => {
                // hold the previous frame until this one is ready: blanking between
                // figures collapses the element to 0x0, and any parent centring on it
                // would snap the avatar to a new position and back
                if (!image || controller.signal.aborted) return;

                rendered = { width: image.width, height: image.height, url: image.url };
            })
            .catch(err => NitroLogger.error('AvatarImage: render failed', err));

        return () => controller.abort();
    });
</script>

<div
    class="avatar-image pixel-art"
    style:width="{width}px"
    style:height="{height}px"
    style:position={position ? 'relative' : undefined}
    style:left={position && resizeFrom ? position.x - resizeFrom.x + 'px' : undefined}
    style:top={position && resizeFrom ? position.y - resizeFrom.y + 'px' : undefined}
    style:background-image={rendered
        ? `url(${rendered.url})`
        : placeholder
          ? `url(${placeholder})`
          : 'none'}
    style:background-position={rendered && frame
        ? `${Math.trunc((frame.width - rendered.width) / 2)}px ${Math.trunc((frame.height - rendered.height) / 2) + backgroundOffsetY}px`
        : rendered
          ? `center ${backgroundOffsetY}px`
          : 'center'}
></div>

<style>
    .avatar-image {
        flex-shrink: 0;
        background-repeat: no-repeat;
        pointer-events: none;
    }
</style>
