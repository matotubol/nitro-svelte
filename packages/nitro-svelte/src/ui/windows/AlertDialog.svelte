<script lang="ts">
    import { innerHeight, innerWidth } from 'svelte/reactivity/window';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import ModalDialog from './ModalDialog.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { regionStyle, resizedLayoutPosition } from '#base/ui/layout/layout';
    import { alertLayout } from '#base/runtime/windows/alertLayout.generated';
    import { simpleAlertLayout } from '#base/runtime/windows/simpleAlertLayout.generated';
    import { confirmLayout } from '#base/runtime/windows/confirmLayout.generated';

    type Props = {
        title: string;
        message: string;
        subtitle?: string;
        appearance?: 'standard' | 'simple' | 'confirm';
        onconfirm?: () => void;
        onclose: () => void;
    };
    const {
        title,
        message,
        subtitle,
        appearance = 'standard',
        onconfirm,
        onclose,
    }: Props = $props();
    const simple = $derived(appearance === 'simple');
    const confirm = $derived(appearance === 'confirm');
    const layout = $derived(
        simple ? simpleAlertLayout : confirm ? confirmLayout : alertLayout,
    );
    const sr = simpleAlertLayout.regions;
    const simpleMessage = sr['list/list_top/message'];
    const simpleClose = sr['list/list_bottom/close_button'];
    let simpleListHeight = $state(0);
    const summary = $derived(
        confirm
            ? confirmLayout.regions._alert_description
            : alertLayout.regions._alert_summary,
    );
    const cancel = confirmLayout.regions._alert_button_cancel;
    const list = alertLayout.regions._alert_button_list;
    const ok = $derived(
        confirm
            ? confirmLayout.regions._alert_button_ok
            : alertLayout.regions['_alert_button_list/_alert_button_ok'],
    );
    let summaryHeight = $state(0);
    const additionalHeight = $derived(Math.max(0, summaryHeight - summary.height));
    // SimpleAlertDialog sizes the frame to the arranged list plus 40 pixels.
    const height = $derived(
        simple
            ? (simpleListHeight || sr.list.height) + 40
            : layout.height + additionalHeight,
    );
    const position = $derived({
        x: Math.max(
            0,
            Math.floor(((innerWidth.current ?? layout.width) - layout.width) / 2),
        ),
        y: Math.max(0, Math.floor(((innerHeight.current ?? height) - height) / 2)),
    });
    // Standard alerts dispose the cancel/custom children. The list auto-sizes to
    // the remaining OK button around its XML midpoint.
    const okPosition = $derived(
        confirm ? ok : resizedLayoutPosition(list, ok.width, list.height),
    );
    function desktop(node: HTMLElement) {
        document.body.appendChild(node);
        return { destroy: () => node.remove() };
    }
</script>

<div class="contents" use:desktop>
    <ModalDialog
        {title}
        {onclose}
        width={layout.width}
        {height}
        {position}
        variant={layout.style}
        frameTint={layout.color}
        modal={simple}
        hideClose={simple}
        dismissOnOutside={false}
        contentInsets={{
            top: Number(layout.variables.margin_top),
            horizontal: Number(layout.variables.margin_left),
            bottom: Number(layout.variables.margin_bottom),
        }}
        draggable={!simple}
    >
        {#if simple}
            <div
                bind:clientHeight={simpleListHeight}
                class="absolute flex flex-col"
                style:left={sr.list.x + 'px'}
                style:top={sr.list.y + 'px'}
                style:width={sr.list.width + 'px'}
                style:gap={sr.list.variables.spacing + 'px'}
            >
                <div>
                    {#if subtitle}<FlashLabel
                            {...layoutLabelProps(sr['list/list_top/subtitle'])}
                            text={subtitle}
                            onloadfont={loadFlashFont}
                        />{/if}
                    <p
                        class="m-0 max-h-[50vh] overflow-auto"
                        role="alert"
                        style:width={simpleMessage.width + 'px'}
                        style:padding-bottom={simpleMessage.variables.margin_bottom +
                            'px'}
                    >
                        <FlashLabel
                            {...layoutLabelProps(simpleMessage)}
                            text={message.replaceAll('\\n', '\n')}
                            onloadfont={loadFlashFont}
                        />
                    </p>
                </div>
                <div
                    class="flex flex-col"
                    style:gap={sr['list/list_bottom'].variables.spacing + 'px'}
                >
                    <div
                        class="relative"
                        style:height={sr['list/list_bottom/static_bitmap1'].height +
                            'px'}
                    >
                        <img
                            class="pixel-art absolute bottom-0 h-[2px] w-full"
                            src="/assets/images/layouts/dialog_horizontal_separator.png"
                            alt=""
                        />
                    </div>
                    <Button
                        family="buttonThick"
                        variant={simpleClose.style}
                        tint={simpleClose.color}
                        style={'margin-left:' +
                            simpleClose.x +
                            'px;width:' +
                            simpleClose.width +
                            'px;height:' +
                            simpleClose.height +
                            'px'}
                        onclick={onclose}
                    >
                        <FlashLabel
                            {...layoutLabelProps(simpleClose)}
                            text={i18n.t(simpleClose.caption, 'Close')}
                            center
                            onloadfont={loadFlashFont}
                        />
                    </Button>
                </div>
            </div>
        {:else}
            <p
                bind:clientHeight={summaryHeight}
                class="absolute m-0 break-words whitespace-pre-line"
                style:top={summary.y + 'px'}
                style:left={summary.x + 'px'}
                style:width={summary.width + 'px'}
                style:min-height={summary.height + 'px'}
                role="alert"
            >
                <FlashLabel
                    {...layoutLabelProps(summary)}
                    text={message.replaceAll('\\n', '\n')}
                    onloadfont={loadFlashFont}
                />
            </p>
            {#if confirm}
                <button
                    type="button"
                    class="cursor-pointer text-center"
                    style={regionStyle(layout, {
                        ...cancel,
                        y: cancel.y + additionalHeight,
                    })}
                    onclick={onclose}
                >
                    <FlashLabel
                        {...layoutLabelProps(cancel)}
                        text={i18n.t(cancel.caption, 'Cancel')}
                        center
                        onloadfont={loadFlashFont}
                    />
                </button>
            {/if}
            <Button
                family="buttonThick"
                variant={ok.style}
                tint={'color' in ok ? ok.color : undefined}
                style={regionStyle(layout, {
                    ...ok,
                    x: okPosition.x,
                    y: okPosition.y + additionalHeight,
                })}
                onclick={onconfirm ?? onclose}
            >
                <FlashLabel
                    {...layoutLabelProps(ok)}
                    text={i18n.t('generic.ok', 'OK')}
                    center
                    onloadfont={loadFlashFont}
                />
            </Button>
        {/if}
    </ModalDialog>
</div>
