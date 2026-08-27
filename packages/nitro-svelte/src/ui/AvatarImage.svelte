<script lang="ts">
    import type { AvatarGenderType } from '@nitrodevco/nitro-api';
    import { AvatarScaleType, AvatarSetType, NitroLogger } from '@nitrodevco/nitro-api';
    import {
        AvatarImageView,
        GetAvatarRenderManager,
    } from '@nitrodevco/nitro-renderer';

    import { boot } from '#base/core/boot/boot.svelte';

    /**
     * 'avatar' crops to the figure's visible bounds, so the image size changes with
     * the figure (taller hair -> taller image). 'imager' renders into the fixed Habbo
     * imager viewport, so every figure comes back the same size and stays put. 'face'
     * is the 50x50 head viewport — directions 2 and 3 only.
     */
    type AvatarCrop = 'avatar' | 'face' | 'imager';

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
     * createAvatarImageAsync resolves only once the figure's libraries have downloaded,
     * so there is no placeholder frame to swap out. Every prop is captured BEFORE the
     * first await — reads after one are not tracked and would silently stop being
     * dependencies.
     */
    $effect(() => {
        const currentFigure = figure;
        const currentGender = gender;
        const currentDirection = direction;
        const currentScale = scale;
        const currentCrop = crop;
        const setType = headOnly ? AvatarSetType.Head : AvatarSetType.Full;
        // avatar assets stream in after the socket connects; asking earlier only
        // yields a placeholder figure
        const isReady = boot.isAvatarReady;

        if (!currentFigure) {
            rendered = undefined;

            return;
        }

        if (!isReady) return;

        // AbortController rather than a captured boolean, read through a call: TS
        // narrows both a captured boolean and a readonly property to constant-false
        // across the awaits, and a function result is the honest "check again"
        const controller = new AbortController();
        const aborted = (): boolean => controller.signal.aborted;

        (async () => {
            let avatar;

            try {
                avatar = await GetAvatarRenderManager().createAvatarImageAsync(
                    currentFigure,
                    AvatarScaleType.Large,
                    currentGender,
                );

                if (!avatar || aborted()) return;

                avatar.setDirection(AvatarSetType.Full, currentDirection);
                avatar.setDirection(AvatarSetType.Head, currentDirection);

                const image =
                    currentCrop === 'avatar'
                        ? await avatar.getCroppedImageAsync(
                              setType,
                              false,
                              currentScale,
                          )
                        : await AvatarImageView.renderImage(avatar, {
                              type: currentCrop,
                              setType,
                              scale: currentScale,
                          });

                if (!image || aborted()) return;

                // hold the previous frame until this one is ready: blanking between
                // figures collapses the element to 0x0, and any parent centring on it
                // would snap the avatar to a new position and back
                rendered = { width: image.width, height: image.height, url: image.src };
            } finally {
                // rule 5 — whoever creates a pixi-backed object destroys it, including
                // on the cancelled path where nothing consumed the result
                avatar?.dispose();
            }
        })().catch(err => NitroLogger.error('AvatarImage: render failed', err));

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
