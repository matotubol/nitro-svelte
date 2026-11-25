<script lang="ts">
    import { followInternalLink } from '#base/features/navigation/api';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import type { NotificationDialogItem } from './notifications.state.svelte';

    const {
        item,
        active,
        onclose,
    }: { item: NotificationDialogItem; active: boolean; onclose: () => void } =
        $props();
    const simple = $derived(item.mode === 'helpReceipt');
    let imageFailed = $state(false);
    function followAction(): void {
        if (item.link?.kind !== 'event') return;
        onclose();
        followInternalLink(item.link.path);
    }
</script>

<ModalDialog
    title={item.title}
    {onclose}
    width={simple ? 310 : 306}
    variant={3}
    frameTint={item.critical ? '#c42f3d' : '#67a3bf'}
    contentInsets={simple
        ? { top: 30, horizontal: 1, bottom: 1 }
        : { top: 36, horizontal: 3, bottom: 3 }}
    dismissOnOutside={false}
    hideClose={simple}
    busy={!active}
    draggable
>
    <div
        class="flex max-h-[65vh] min-h-[46px] items-start overflow-auto text-black"
        class:p-2={simple}
    >
        {#if item.imageUrl && !imageFailed}
            <img
                class="pixel-art max-w-[50%] shrink-0 object-contain"
                src={item.imageUrl}
                alt=""
                onerror={() => (imageFailed = true)}
            />
        {/if}
        <div class="min-w-0 flex-1">
            <FlashLabel
                text={item.message}
                textStyle="u_regular"
                onloadfont={loadFlashFont}
                wrap={16}
            />
            {#if item.link?.kind === 'external'}
                <a
                    href={item.link.url}
                    target="habboMain"
                    rel="noopener"
                    class="mt-2 block break-words underline"
                    onclick={event => {
                        event.preventDefault();
                        if (simple)
                            window.open(event.currentTarget.href, '_blank', 'noopener');
                        else {
                            const page = window.open(
                                event.currentTarget.href,
                                'habboMain',
                            );
                            if (page) page.opener = null;
                        }
                    }}>{item.linkTitle}</a
                >
            {:else if item.link}
                <Button class="mt-2" onclick={followAction}>{item.linkTitle}</Button>
            {/if}
        </div>
    </div>
    {#if simple}
        <div class="flex justify-center py-2">
            <Button family="buttonThick" variant={3} tint="#efefef" onclick={onclose}>
                {i18n.t('alert.close.button', 'Close')}
            </Button>
        </div>
    {/if}
</ModalDialog>
