<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { HTMLAttributes } from 'svelte/elements';

    type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
        children: Snippet;
        variant?: 0 | 1 | 3 | 100;
    };

    const {
        children,
        variant = 3,
        class: className = '',
        ...attributes
    }: Props = $props();
</script>

<!-- A native scroll viewport must be focusable for keyboard scrolling, even without controls. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
    tabindex="0"
    {...attributes}
    data-scrollbar-skin={variant}
    class={[
        'skin-scroll-area min-h-0 min-w-0 overflow-auto overscroll-contain focus-visible:outline-offset-[-2px]',
        className,
    ]}
>
    {@render children()}
</div>
