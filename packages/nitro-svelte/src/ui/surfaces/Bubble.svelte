<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { HTMLAttributes } from 'svelte/elements';
    import { BUBBLE_SKINS, type BubbleVariant } from '#base/theme/skins/surface';
    import NineSlice from './NineSlice.svelte';

    type Props = HTMLAttributes<HTMLDivElement> & {
        variant?: BubbleVariant;
        tint?: string;
        pointer?: { width: number; height: number };
        children: Snippet;
    };
    const {
        variant = 7,
        tint,
        pointer,
        children,
        class: className = '',
        ...attributes
    }: Props = $props();
</script>

<div {...attributes} class="bubble-surface isolate {className}">
    <div class="pointer-events-none absolute inset-[6px] -z-10">
        <NineSlice {...BUBBLE_SKINS[variant]} {tint} />
    </div>
    {#if pointer}<div
            class="pointer"
            aria-hidden="true"
            style:width={pointer.width + 'px'}
            style:height={pointer.height + 'px'}
            style:left={'round(down, calc(var(--object-menu-pointer, 50%) - ' +
                pointer.width / 2 +
                'px), 1px)'}
        >
            <NineSlice
                image="var(--tip-image, var(--bubblepointerdown-src))"
                slice="0 fill"
                width="0"
                {tint}
            />
        </div>{/if}
    {@render children()}
</div>

<style>
    .pointer {
        position: absolute;
        bottom: 0;
        isolation: isolate;
        pointer-events: none;
    }
    :global([data-object-menu-pointer-direction='up']) .pointer {
        top: 0;
        bottom: auto;
        --tip-image: var(--bubblepointerup-src);
    }
    @layer components {
        .bubble-surface {
            position: relative;
        }
    }
</style>
