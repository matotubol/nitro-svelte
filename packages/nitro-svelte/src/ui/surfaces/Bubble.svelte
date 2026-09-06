<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { HTMLAttributes } from 'svelte/elements';
    import { BUBBLE_SKINS, type BubbleVariant } from '#base/theme/skins/surface';
    import NineSlice from './NineSlice.svelte';

    type Props = HTMLAttributes<HTMLDivElement> & {
        variant?: BubbleVariant;
        children: Snippet;
    };
    const {
        variant = 7,
        children,
        class: className = '',
        ...attributes
    }: Props = $props();
</script>

<div {...attributes} class="bubble-surface isolate {className}">
    <div class="pointer-events-none absolute inset-[6px] -z-10">
        <NineSlice {...BUBBLE_SKINS[variant]} />
    </div>
    {@render children()}
</div>

<style>
    @layer components {
        .bubble-surface {
            position: relative;
        }
    }
</style>
