<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { HTMLButtonAttributes } from 'svelte/elements';

    import {
        skinBindings,
        type SkinVariant,
        skinVariables,
    } from '#base/theme/skins/controls';

    import SkinBackground from '#base/ui/surfaces/SkinBackground.svelte';

    type Props = Omit<HTMLButtonAttributes, 'children'> & {
        children: Snippet;
        tint?: string;
        /** When provided, this is a toggle button with native aria-pressed semantics. */
        selected?: boolean;
    } & (
            | { family?: 'button'; variant?: SkinVariant<'button'> }
            | { family: 'buttonThick'; variant?: SkinVariant<'buttonThick'> }
            | { family: 'containerButton'; variant?: SkinVariant<'containerButton'> }
        );

    const {
        children,
        variant,
        family = 'button',
        tint,
        selected,
        class: className = '',
        style = '',
        type = 'button',
        ...attributes
    }: Props = $props();

    const skinStyle = $derived(
        [
            variant === undefined
                ? ''
                : family === 'containerButton'
                  ? skinVariables(
                        'containerButton',
                        variant as SkinVariant<'containerButton'>,
                    )
                  : family === 'buttonThick'
                    ? skinVariables(
                          'buttonThick',
                          variant as SkinVariant<'buttonThick'>,
                      )
                    : skinVariables('button', variant as SkinVariant<'button'>),
            skinBindings(family),
        ]
            .filter(Boolean)
            .join(';'),
    );
</script>

<button
    {...attributes}
    {type}
    class={['skin-control focus-visible:outline-offset-1', className]}
    style="{skinStyle};{style ?? ''}"
    data-skin-selected={selected}
    aria-pressed={selected ?? attributes['aria-pressed']}
>
    <SkinBackground {tint} />
    {@render children()}
</button>
