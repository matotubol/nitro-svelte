<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { regionStyle, type LayoutRegion } from '#base/ui/layout/layout';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import Bubble from '#base/ui/surfaces/Bubble.svelte';
    import AtlasIcon from '#base/ui/surfaces/AtlasIcon.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { avatarMenuLayout as source } from '../../avatarInfo/layouts/avatarMenuLayout';

    const {
        name,
        onaccept,
        ondecline,
        onprofile,
        onclose,
    }: {
        name: string;
        onaccept: () => void;
        ondecline: () => void;
        onprofile: () => void;
        onclose: () => void;
    } = $props();
    const layout = source.request,
        r = layout.regions,
        shell = r.bubble1;
    const icon = r['bubble1/profile_icon'],
        region = r['bubble1/profile_region'],
        message = r['bubble1/profile_region/text'];
    const decline = r['bubble1/decline_button'],
        link = r['bubble1/decline_button/text1'];
    const accept = r['bubble1/accept_button'],
        tick = r['bubble1/accept_button/icon1'],
        label = r['bubble1/accept_button/text2'];
    const box = (rect: LayoutRegion) => regionStyle(layout, rect);
    const atlas = '/assets/images/layouts/habbo_icons_png.png';
    let hovered = $state<'name' | 'icon'>();
    const text = $derived(
        i18n.t('widget.friendrequest.from', 'Friend request from %username%', {
            username: name,
        }),
    );
    const textStyle = $derived(layoutLabelProps(message));
    const hint = $derived(
        i18n.t('infostand.profile.link.tooltip', 'Click to view profile'),
    );
</script>

<section
    class="relative text-white"
    style:width={layout.width + 'px'}
    style:height={layout.height + 'px'}
    aria-label={text}
>
    <Bubble
        variant={shell.style}
        tint={shell.color}
        pointer={source.pointer}
        style={box(shell)}
    >
        <div
            class="absolute"
            style:inset={source.insets.top +
                'px ' +
                source.insets.right +
                'px ' +
                source.insets.bottom +
                'px ' +
                source.insets.left +
                'px'}
        >
            <button
                type="button"
                class="cursor-pointer"
                style={box(icon)}
                aria-label={hint}
                title={hint}
                onclick={onprofile}
                onpointerenter={() => (hovered = 'icon')}
                onpointerleave={() => (hovered = undefined)}
                onfocus={() => (hovered = 'icon')}
                onblur={() => (hovered = undefined)}
            >
                <AtlasIcon
                    image={atlas}
                    sprite={source.icons[hovered === 'icon' ? 22 : icon.style]}
                />
            </button>
            <button
                type="button"
                class="cursor-pointer overflow-hidden text-left"
                style={box(region)}
                title={hint}
                onclick={onprofile}
                onpointerenter={() => (hovered = 'name')}
                onpointerleave={() => (hovered = undefined)}
                onfocus={() => (hovered = 'name')}
                onblur={() => (hovered = undefined)}
            >
                <span style={box(message)}
                    ><FlashLabel
                        {...textStyle}
                        format={{ ...textStyle.format, underline: hovered === 'name' }}
                        {text}
                        onloadfont={loadFlashFont}
                    /></span
                >
            </button>
            <button
                type="button"
                class="cursor-pointer text-left"
                style={box(decline)}
                onclick={ondecline}
            >
                <span style={box(link)}
                    ><FlashLabel
                        inline
                        autoSizeField
                        {...layoutLabelProps(link)}
                        text={i18n.t(link.caption, 'Decline')}
                        onloadfont={loadFlashFont}
                    /></span
                >
            </button>
            <Button
                family="containerButton"
                variant={accept.style}
                style={box(accept)}
                onclick={onaccept}
            >
                <span style={box(tick)}
                    ><AtlasIcon
                        image={atlas}
                        sprite={source.icons[tick.style]}
                        tint={tick.color}
                    /></span
                >
                <span class="flex items-start text-left" style={box(label)}
                    ><FlashLabel
                        inline
                        autoSizeField
                        {...layoutLabelProps(label)}
                        text={i18n.t(label.caption, 'Accept')}
                        onloadfont={loadFlashFont}
                    /></span
                >
            </Button>
            <button
                type="button"
                class="nitro-close-button"
                style={box(r['bubble1/close_button'])}
                aria-label="Dismiss friend request"
                onclick={onclose}
            ></button>
        </div>
    </Bubble>
</section>
