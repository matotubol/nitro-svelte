<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { menuItems } from './menuItems.generated';
    import { toolbar } from './toolbar.state.svelte';
    type Props = {
        item: keyof typeof menuItems;
        icon: string;
        label: string;
        onclick?: () => void;
    };

    const { item, icon, label, onclick }: Props = $props();
    const layout = $derived(menuItems[item]);
    const caption = $derived(i18n.interpolate(i18n.t(layout.caption.caption)));
    let hovered = $state(false);
</script>

<button
    type="button"
    class="toolbar-menu-button"
    aria-label={caption === layout.caption.caption ? label : caption}
    onpointerenter={() => (hovered = true)}
    onpointerleave={() => (hovered = false)}
    onclick={() => {
        toolbar.closeMenu();
        onclick?.();
    }}
    style:width={layout.box.width + 'px'}
    style:height={layout.box.height + 'px'}
>
    <span
        class="toolbar-menu-icon {icon}"
        style={regionStyle(layout.box, layout.icon)}
        aria-hidden="true"
    ></span>
    <span class="toolbar-menu-label" style={regionStyle(layout.box, layout.caption)}
        ><FlashLabel
            text={caption}
            {...layoutLabelProps(layout.caption)}
            color={hovered ? 0x21cff4 : layout.caption.text.color}
            class="size-full"
            topAligned
            center
            onloadfont={loadFlashFont}
        /></span
    >
</button>

<style>
    .toolbar-menu-button {
        position: relative;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
    }

    .toolbar-menu-button:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: 1px;
    }

    .toolbar-menu-icon {
        display: block;
        margin-inline: auto;
        background-repeat: no-repeat;
        background-position: center;
        image-rendering: var(--ui-image-rendering);
        filter: grayscale(1);
    }

    .toolbar-menu-label {
        display: block;
        overflow: hidden;
        color: #ffffff;
        font-size: 9px;
        line-height: 14px;
        text-align: center;
        white-space: nowrap;
    }

    .toolbar-menu-button:hover .toolbar-menu-icon {
        filter: grayscale(0);
    }
    .toolbar-menu-button:hover .toolbar-menu-label {
        color: #21cff4;
    }
</style>
