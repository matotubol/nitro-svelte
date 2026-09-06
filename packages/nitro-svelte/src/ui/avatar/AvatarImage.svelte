<script lang="ts">
    import type { AvatarGenderType } from '@nitrodevco/nitro-api';
    import { NitroLogger } from '@nitrodevco/nitro-api';

    import { boot } from '#base/core/boot/boot.svelte';

    import type { AvatarCrop } from './avatarImagery';
    import { avatarImagery } from './avatarImagery';

    type Props = {
        figure: string;
        gender: AvatarGenderType;
        headOnly?: boolean;
        direction?: number;
        scale?: number;
        crop?: AvatarCrop;
        offsetY?: number;
    };

    const {
        figure,
        gender,
        headOnly = false,
        direction = 0,
        scale = 1,
        crop = 'avatar',
        offsetY,
    }: Props = $props();

    const backgroundOffsetY = $derived(offsetY ?? (crop === 'avatar' ? -8 : 0));

    let rendered = $state.raw<
        { width: number; height: number; url: string } | undefined
    >(undefined);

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

        avatarImagery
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
    class="avatar-image"
    style:width="{rendered?.width ?? 0}px"
    style:height="{rendered?.height ?? 0}px"
    style:background-image={rendered ? `url(${rendered.url})` : 'none'}
    style:background-position="center {backgroundOffsetY}px"
></div>

<style>
    .avatar-image {
        background-repeat: no-repeat;
        pointer-events: none;
        /* the figure is extracted at scale 1; on a HiDPI screen the browser upscales
           it, and nearest-neighbour is the correct answer for pixel art */
        image-rendering: pixelated;
    }
</style>
