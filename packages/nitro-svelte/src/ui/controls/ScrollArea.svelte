<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { HTMLAttributes } from 'svelte/elements';
    import {
        scrollbarBindings,
        scrollbarVariables,
        type ScrollbarVariant,
    } from '#base/theme/skins/scrollbar';

    type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
        children: Snippet;
        variant?: ScrollbarVariant;
        ref?: HTMLDivElement;
    };

    let {
        children,
        variant,
        ref = $bindable(),
        class: className = '',
        style = '',
        ...attributes
    }: Props = $props();
</script>

<!-- A native scroll viewport must be focusable for keyboard scrolling, even without controls. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
    bind:this={ref}
    tabindex="0"
    {...attributes}
    data-scrollbar-skin={variant}
    style="{variant === undefined
        ? ''
        : scrollbarVariables(variant)};{scrollbarBindings()};{style ?? ''}"
    class={[
        'skin-scroll-area min-h-0 min-w-0 overflow-auto overscroll-contain focus-visible:outline-offset-[-2px]',
        className,
    ]}
>
    {@render children()}
</div>
