<script lang="ts">
    import { friends } from '#base/features/friends/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { startPanelDrag } from '#base/lib/panelDrag';
    import { FRAME_SKINS } from '#base/theme/skins/surface';
    import Button from '#base/ui/controls/Button.svelte';
    import NineSlice from '#base/ui/surfaces/NineSlice.svelte';
    import { friendBarAlertLayout as layout } from './friendBarAlertLayout.generated';

    const visible = $derived(friends.findResult !== null || friends.followError);
    const title = $derived(
        friends.followError
            ? i18n.t('friendbar.follow.error.title', 'Visit friend')
            : friends.findResult
              ? i18n.t('friendbar.find.success.title', 'Find Friends')
              : i18n.t('friendbar.find.error.title', 'Find Friends'),
    );
    const message = $derived(
        friends.followError
            ? i18n.t(
                  'friendbar.follow.error',
                  'Your friend cannot be visited right now.',
              )
            : friends.findResult
              ? i18n.t(
                    'friendbar.find.success.text',
                    'A room has been found. Time to meet new friends!',
                )
              : i18n.t(
                    'friendbar.find.error.text',
                    'No suitable room was found. Please try again later.',
                ),
    );
    const titleId = $props.id();
    let offsetX = $state(0);
    let offsetY = $state(0);

    $effect(() => {
        if (!visible) {
            offsetX = 0;
            offsetY = 0;
        }
    });

    function drag(event: PointerEvent): void {
        const startX = offsetX;
        const startY = offsetY;
        startPanelDrag(event, (x, y) => {
            offsetX = startX + x;
            offsetY = startY + y;
        });
    }
</script>

{#if visible}
    <!-- notify() is not alertWithModal(): only this window intercepts pointer input. -->
    <div
        role="dialog"
        aria-labelledby={titleId}
        aria-describedby="{titleId}-summary"
        class="pointer-events-auto fixed isolate text-black"
        style:width="{layout.width}px"
        style:min-height="{layout.height}px"
        style:left="calc(50% - {layout.width / 2}px + {offsetX}px)"
        style:top="calc(50% - {layout.height / 2}px + {offsetY}px)"
        style:z-index={windows.modalZIndex}
        style:filter="drop-shadow(3px 3px 2px rgb(0 0 0 / 0.35))"
    >
        <NineSlice {...FRAME_SKINS[3]} tint={layout.tint} />
        <NineSlice
            image={FRAME_SKINS[3].overlay}
            slice={FRAME_SKINS[3].slice}
            width={FRAME_SKINS[3].width}
        />
        <!-- frame_3/header_3: titlebar (6,6), label y=2, controls y=2. -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <header
            class="absolute top-[6px] right-2 left-[6px] h-[27px] cursor-move"
            onpointerdown={drag}
        >
            <h2
                id={titleId}
                class="font-ubuntu-bold absolute top-[2px] right-6 left-6 m-0 text-center text-[12px] leading-[15px] text-white"
            >
                <FlashLabel
                    text={title}
                    textStyle="u_frame_title"
                    color={0xffffff}
                    center
                    onloadfont={loadFlashFont}
                />
            </h2>
            <button
                type="button"
                class="nitro-close-button absolute top-[2px] right-px"
                aria-label={i18n.t('generic.close', 'Close')}
                onclick={() => friends.dismissBarNotice()}
            ></button>
        </header>
        <div
            style:padding-top="{layout.summary.y}px"
            style:padding-bottom="{layout.height -
                layout.button.y -
                layout.button.height}px"
        >
            <p
                id="{titleId}-summary"
                class="text-style-u-regular m-0 leading-[14px] whitespace-pre-line"
                style:margin-left="{layout.summary.x}px"
                style:width="{layout.summary.width}px"
                style:min-height="{layout.summary.minHeight}px"
            >
                <FlashLabel
                    text={message}
                    textStyle="u_regular"
                    wrap="font"
                    topAligned
                    onloadfont={loadFlashFont}
                />
            </p>
            <div
                class="flex justify-center"
                style:margin-top="{layout.button.y -
                    layout.summary.y -
                    layout.summary.minHeight}px"
            >
                <Button
                    family="buttonThick"
                    variant={3}
                    class="font-ubuntu-bold text-[12px]"
                    style="width:{layout.button.width}px;height:{layout.button
                        .height}px;padding:0"
                    onclick={() => friends.dismissBarNotice()}
                    ><FlashLabel
                        text={i18n.t('generic.ok', 'OK')}
                        textStyle="button_shiny_bold"
                        center
                        onloadfont={loadFlashFont}
                    /></Button
                >
            </div>
        </div>
    </div>
{/if}
