<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import Border from '#base/ui/surfaces/Border.svelte';

    import { navigatorLayout } from '../layouts/navigatorLayout';

    type Props = {
        action: keyof typeof navigatorLayout.actions;
        label: string;
        title: string;
        onclick: () => void;
    };

    const { action, label, title, onclick }: Props = $props();
    const layout = $derived(navigatorLayout.actions[action]);
</script>

<div
    style={regionStyle(navigatorLayout.regions.rightPane, {
        ...layout,
        vertical: 'end',
    })}
>
    <Border variant={layout.skin} class="h-full overflow-hidden">
        <button
            type="button"
            class="cursor-pointer overflow-hidden border-0 bg-transparent p-0"
            style={regionStyle(layout, layout.button)}
            {title}
            {onclick}
        >
            <span
                class="pointer-events-none grid place-items-center"
                style={regionStyle(layout.button, layout.image)}
            >
                <img class="pixel-art max-w-none" src={layout.image.src} alt="" />
            </span>
            <span
                class="text-style-id-heading-2 text-center"
                style={regionStyle(layout.button, layout.label)}
            >
                <FlashLabel
                    text={label}
                    textStyle="navigator_action"
                    onloadfont={loadFlashFont}
                    wrap={14}
                    maxLines={2}
                    center
                />
            </span>
        </button>
    </Border>
</div>
