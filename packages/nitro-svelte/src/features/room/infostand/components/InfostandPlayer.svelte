<script lang="ts">
    import type { RoomUnit } from '#base/features/room/roomUnits.state.svelte';
    import { user } from '#base/features/user/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import InfostandPanel from './InfostandPanel.svelte';
    import { infostand } from '../infostand.state.svelte';
    const { unit, onclose }: { unit: RoomUnit; onclose: () => void } = $props();
    const own = $derived(unit.webId === user.userId);
    const editable = $derived(
        own && config.values['infostand.motto.change.enabled'] !== false,
    );
    const badges = $derived(infostand.badges[unit.webId] ?? []);
    const relationships = $derived(
        (infostand.relationships[unit.webId] ?? []).filter(entry => entry.count > 0),
    );
    const slots = [1, 0, 2, 3, 4, 5];
    let mottoInput = $state<HTMLTextAreaElement>();
    function sizeMotto(element: HTMLTextAreaElement): void {
        element.style.height = '23px';
        element.style.height = `${Math.max(23, Math.min(50, element.scrollHeight))}px`;
    }
    $effect(() => {
        void unit.motto;
        if (mottoInput) sizeMotto(mottoInput);
    });
    function badgeUrl(code: string): string | undefined {
        return config
            .getString('badge.asset.url')
            ?.replace('%badgename%', encodeURIComponent(code));
    }
</script>

<InfostandPanel title={unit.name} player {onclose}>
    <div class="flex flex-col gap-[3px]">
        <div class="h-px bg-[#333333]"></div>
        <div class="flex h-[132px] gap-[5px]">
            <Border
                variant={0}
                tint="#666666"
                class="h-[130px] w-[67px] shrink-0 overflow-hidden"
            >
                <div class="absolute inset-[2px] flex items-center justify-center">
                    <AvatarImage
                        figure={unit.figure}
                        gender={unit.gender}
                        direction={4}
                        offsetY={0}
                    />
                </div>
            </Border>
            <div class="grid grid-cols-[42px_42px] grid-rows-[42px_42px_42px] gap-px">
                {#each slots as slot (slot)}
                    {@const badge = badges.find(item => item.slot === slot)}
                    {@const url = badge ? badgeUrl(badge.code) : undefined}
                    <div class="grid size-[42px] place-items-center">
                        {#if badge && url}<img
                                src={url}
                                alt={i18n.t(`badge_name_${badge.code}`, badge.code)}
                                title={i18n.t(`badge_desc_${badge.code}`, '')}
                                class="pixel-art max-h-[42px] max-w-[42px]"
                            />{/if}
                    </div>
                {/each}
            </div>
        </div>
        {#if unit.motto || own}
            <div class="h-px bg-[#333333]"></div>
            <Border
                variant={0}
                tint="#666666"
                class="min-h-[26px] py-[2px] pr-[10px] pl-[20px]"
            >
                {#if editable}<img
                        src="/assets/flash/infostand/pencil-icon.png"
                        class="absolute top-[4px] left-[3px]"
                        alt=""
                    />{/if}
                <textarea
                    aria-label={i18n.t('infostand.motto.change', 'Change your motto')}
                    value={unit.motto}
                    readonly={!editable}
                    rows={1}
                    bind:this={mottoInput}
                    oninput={event => sizeMotto(event.currentTarget)}
                    maxlength={254}
                    placeholder={own
                        ? i18n.t('infostand.motto.change', 'Change your motto')
                        : ''}
                    class="block max-h-[50px] min-h-[23px] w-full resize-none border-0 bg-transparent p-0 text-xs leading-[15px] text-white outline-none placeholder:text-[#aaaaaa]"
                    onkeydown={event => {
                        if (editable && event.key === 'Enter') {
                            event.preventDefault();
                            infostand.changeMotto(
                                unit.webId,
                                event.currentTarget.value,
                            );
                            event.currentTarget.blur();
                        }
                    }}
                ></textarea>
            </Border>
        {/if}
        {#if config.values['activity.point.display.enabled'] === true && unit.activityPoints !== undefined}
            <div class="h-px bg-[#333333]"></div>
            <p>{i18n.t('infostand.text.achievement_score', 'Achievement score')}</p>
            <p>{unit.activityPoints}</p>
        {/if}
        {#if unit.carryItem}
            <div class="h-px bg-[#333333]"></div>
            <p>
                {i18n.t('infostand.text.handitem', 'Carrying: %item%', {
                    item: i18n.t(`handitem${unit.carryItem}`, String(unit.carryItem)),
                })}
            </p>
        {/if}
        {#if config.values['relationship.status.enabled'] !== false && relationships.length}
            <div class="h-px bg-[#333333]"></div>
            {#each relationships as entry (entry.type)}
                <div class="flex min-h-[16px] items-center gap-1 overflow-hidden">
                    <img
                        src="/assets/flash/friends/icon-{entry.type === 1
                            ? 'heart'
                            : entry.type === 2
                              ? 'smile'
                              : 'bobba'}.png"
                        class="h-[14px] w-[17px] object-contain"
                        alt={entry.type === 1
                            ? 'Heart'
                            : entry.type === 2
                              ? 'Smile'
                              : 'Bobba'}
                    />
                    <span class="truncate">{entry.name}</span>{#if entry.count > 1}<span
                            class="shrink-0">+{entry.count - 1}</span
                        >{/if}
                </div>
            {/each}
        {/if}
    </div>
</InfostandPanel>
