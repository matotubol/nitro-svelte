<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { regionStyle } from '#base/ui/layout/layout';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Bubble from '#base/ui/surfaces/Bubble.svelte';
    import { avatarMenuLayout as source } from '../layouts/avatarMenuLayout';
    const {
        name,
        relation,
        blocked = false,
        person = true,
        fade = true,
    }: {
        name: string;
        relation?: string;
        blocked?: boolean;
        person?: boolean;
        fade?: boolean;
    } = $props();
    const layout = source.hover,
        field = layout.regions.name,
        image = layout.regions.relationship_status;
    const style = layoutLabelProps(field);
    // reflect_horizontal_resize_to_parent makes the bubble grow by the name field's width delta.
    const left = source.insets.left + field.x;
    const right = layout.width - left - field.width;
</script>

<div class="name-bubble" class:fade style:bottom={(person ? 10 : 4) + 'px'}>
    <Bubble
        variant={0}
        tint={layout.color}
        pointer={source.pointer}
        style={'width:max-content;height:' +
            layout.height +
            'px;padding-left:' +
            left +
            'px;padding-right:' +
            right +
            'px;padding-top:' +
            (source.insets.top + field.y) +
            'px'}
    >
        {#if person}<img
                class="pixel-art object-none object-left-top"
                src={'/assets/flash/profile/icons/relationship_status_' +
                    (relation ?? 'none') +
                    '.png'}
                alt={relation ?? ''}
                style={regionStyle(layout, {
                    ...image,
                    x: source.insets.left + image.x,
                    y: source.insets.top + image.y,
                })}
            />{/if}
        <span class="flex"
            ><FlashLabel
                inline
                autoSizeField
                {...style}
                format={{ ...style.format, italic: blocked }}
                fontFace={blocked ? 'ubuntu-italic' : style.fontFace}
                text={blocked ? i18n.t('infostand.blocked_user', 'Blocked user') : name}
                onloadfont={loadFlashFont}
            /></span
        >
    </Bubble>
</div>

<style>
    .name-bubble {
        position: absolute;
        left: 0;
        transform: translateX(round(to-zero, -50%, 1px));
        pointer-events: none;
        user-select: none;
        white-space: nowrap;
    }
    .fade {
        animation: hover-fade 500ms linear 3000ms forwards;
    }
    @keyframes hover-fade {
        to {
            opacity: 0;
        }
    }
</style>
