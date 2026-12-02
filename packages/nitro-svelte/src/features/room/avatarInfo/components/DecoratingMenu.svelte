<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { regionStyle, type LayoutRegion } from '#base/ui/layout/layout';
    import Bubble from '#base/ui/surfaces/Bubble.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { avatarMenuLayout as source } from '../layouts/avatarMenuLayout';
    const { onstop }: { onstop: () => void } = $props();
    const layout = source.decorating,
        r = layout.regions,
        row = r['border/buttons/decorate'],
        button = r['border/buttons/decorate/button'],
        label = r['border/buttons/decorate/button/label'];
    const box = (region: LayoutRegion) => regionStyle(layout, region);
    let hover = $state(false);
</script>

<Bubble
    variant={layout.style}
    tint={layout.color}
    pointer={source.pointer}
    style={'width:' + layout.width + 'px;height:' + layout.height + 'px;opacity:0.8;'}
>
    <div
        class="absolute"
        style:inset={layout.variables.margin_top +
            'px ' +
            layout.variables.margin_right +
            'px ' +
            layout.variables.margin_bottom +
            'px ' +
            layout.variables.margin_left +
            'px'}
    >
        <div
            style={box(r['border/background1'])}
            style:background-color={r['border/background1'].color}
        ></div>
        <div
            class="overflow-hidden"
            style={box({ ...row, x: row.absoluteX, y: row.absoluteY })}
        >
            <Button
                family="containerButton"
                variant={button.style}
                tint={hover ? '#48a4cd' : button.color}
                style={box(button)}
                onclick={onstop}
                onpointerenter={() => (hover = true)}
                onpointerleave={() => (hover = false)}
                onfocus={() => (hover = true)}
                onblur={() => (hover = false)}
            >
                <span class="flex justify-center" style={box(label)}
                    ><FlashLabel
                        inline
                        autoSizeField
                        {...layoutLabelProps(label)}
                        text={i18n.t(label.caption, 'Stop decorating')}
                        onloadfont={loadFlashFont}
                    /></span
                >
            </Button>
        </div>
    </div>
</Bubble>
