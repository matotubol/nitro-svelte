<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { skinTintMatrix } from '#base/theme/skins/surface';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';

    import { roomEntry } from '../roomEntry.state.svelte';
    import { roomDoorbellLayout } from './roomEntryLayout';

    const { row } = roomDoorbellLayout;
    const id = $props.id();
    const acceptTint = `${id}-accept`;
    const denyTint = `${id}-deny`;
    const title = $derived(i18n.t('widgets.doorbell.title', 'Doorbell'));
</script>

{#if roomEntry.knocks.length}
    <ModalDialog
        {title}
        width={roomDoorbellLayout.width}
        height={roomDoorbellLayout.height}
        position={roomDoorbellLayout.position}
        variant={3}
        modal={false}
        draggable
        onclose={() => roomEntry.clearKnocks()}
    >
        <svg class="pointer-events-none absolute size-0" aria-hidden="true">
            <defs>
                <filter id={acceptTint} color-interpolation-filters="sRGB">
                    <feColorMatrix type="matrix" values={skinTintMatrix('#00bb00')} />
                </filter>
                <filter id={denyTint} color-interpolation-filters="sRGB">
                    <feColorMatrix type="matrix" values={skinTintMatrix('#ff0000')} />
                </filter>
            </defs>
        </svg>
        <p
            class="text-style-u-regular leading-4 text-[#f00]"
            style={regionStyle(roomDoorbellLayout, roomDoorbellLayout.message)}
        >
            {i18n.t('widgets.doorbell.info', 'Players are ringing the doorbell.')}
        </p>
        <div
            class="bg-[#eaece8]"
            style={regionStyle(roomDoorbellLayout, roomDoorbellLayout.entries)}
        >
            <ScrollArea
                variant={3}
                class="h-full overflow-x-hidden overflow-y-scroll"
                aria-label={title}
            >
                <ul class="text-style-u-regular">
                    {#each roomEntry.knocks as name (name)}
                        <li
                            class="relative odd:bg-white even:bg-[#eee]"
                            style:height="{row.height}px"
                        >
                            <span
                                class="truncate leading-[17px]"
                                style={regionStyle(row, row.name)}
                                title={name}
                            >
                                {name}
                            </span>
                            <button
                                type="button"
                                class="flex cursor-pointer items-start justify-start focus-visible:outline-2"
                                style={regionStyle(row, row.accept)}
                                aria-label={i18n.t(
                                    'navigator.doorbell.accept',
                                    'Let in',
                                ) +
                                    ': ' +
                                    name}
                                onclick={() => roomEntry.answerKnock(name, true)}
                            >
                                <span
                                    class="habbo-icon icon-accept"
                                    style:filter="url(#{acceptTint})"
                                ></span>
                            </button>
                            <button
                                type="button"
                                class="flex cursor-pointer items-start justify-start focus-visible:outline-2"
                                style={regionStyle(row, row.deny)}
                                aria-label={i18n.t('navigator.doorbell.deny', 'Deny') +
                                    ': ' +
                                    name}
                                onclick={() => roomEntry.answerKnock(name, false)}
                            >
                                <span
                                    class="habbo-icon icon-decline"
                                    style:filter="url(#{denyTint})"
                                ></span>
                            </button>
                        </li>
                    {/each}
                </ul>
            </ScrollArea>
        </div>
    </ModalDialog>
{/if}
