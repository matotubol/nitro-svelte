<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import type { RoomUnit } from '#base/features/room/roomUnits.state.svelte';
    import { user } from '#base/features/user/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import BadgeInfo from '#base/ui/avatar/BadgeInfo.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import InfostandPanel from './InfostandPanel.svelte';
    import InfostandDivider from './InfostandDivider.svelte';
    import InfostandAvatar from './InfostandAvatar.svelte';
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
    // The second cell is reserved for the active group badge in the reference layout.
    const slots = [1, 0, 2, 3, 4, 5];
    const showsCrocodile = $derived(unit.motto.toLowerCase().includes('crikey'));
    const mottoLimit = $derived(
        Math.max(1, Math.floor(config.getNumber('motto.max.length') ?? 38)),
    );
    let mottoInput = $state<HTMLTextAreaElement>();
    function sizeMotto(element: HTMLTextAreaElement): void {
        element.style.height = '23px';
        element.style.height = `${Math.max(23, Math.min(50, element.scrollHeight))}px`;
    }
    $effect(() => {
        void unit.motto;
        if (mottoInput) sizeMotto(mottoInput);
    });
</script>

<InfostandPanel title={unit.name} kind="player" {onclose}>
    <div class="flex flex-col gap-[3px]">
        <InfostandDivider />
        <div class="relative flex h-[132px] gap-[5px]">
            <InfostandAvatar {unit} hidden={showsCrocodile} />
            {#if showsCrocodile}
                <img
                    class="pixel-art pointer-events-none absolute top-[35px] -left-2"
                    src="/assets/flash/infostand/sticker-croco.png"
                    alt=""
                />
            {/if}
            <div
                class="mt-px grid grid-cols-[42px_42px] grid-rows-[42px_42px_42px] gap-px"
            >
                {#each slots as slot (slot)}
                    {@const badge = badges.find(item => item.slot === slot)}
                    <div class="grid size-[42px] place-items-center">
                        {#if badge}
                            {#key unit.webId + ':' + badge.code + ':' + badge.rarity + ':' + badge.ownerCount}
                                <BadgeInfo
                                    code={badge.code}
                                    size={42}
                                    rarity={badge.rarity}
                                    ownerCount={badge.ownerCount}
                                />
                            {/key}
                        {/if}
                    </div>
                {/each}
            </div>
        </div>
        {#if unit.motto || own}
            <InfostandDivider />
            <Border
                variant={0}
                tint="#666666"
                class="min-h-[26px] py-[2px] pr-[10px] pl-[20px]"
            >
                {#if editable}<img
                        src="/assets/flash/infostand/pencil-icon.png"
                        class="pixel-art pointer-events-none absolute top-1/2 left-[3px] -translate-y-1/2"
                        alt=""
                    />{/if}
                {#if editable}
                    <textarea
                        aria-label={i18n.t(
                            'infostand.motto.change',
                            'Change your motto',
                        )}
                        value={unit.motto}
                        rows={1}
                        bind:this={mottoInput}
                        oninput={event => sizeMotto(event.currentTarget)}
                        maxlength={mottoLimit}
                        placeholder={own
                            ? i18n.t('infostand.motto.change', 'Change your motto')
                            : ''}
                        class="block max-h-[50px] min-h-[23px] w-full resize-none border-0 bg-transparent p-0 pt-1 text-[9px] leading-[13px] text-white outline-none placeholder:text-[#aaaaaa] focus-visible:outline-1"
                        onkeydown={event => {
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                infostand.changeMotto(
                                    unit.webId,
                                    event.currentTarget.value,
                                );
                                event.currentTarget.blur();
                            }
                        }}
                    ></textarea>
                {:else}
                    <FlashLabel
                        text={unit.motto ||
                            i18n.t('infostand.motto.change', 'Change your motto')}
                        textStyle="regular_advanced"
                        onloadfont={loadFlashFont}
                        color={unit.motto ? 0xffffff : 0xaaaaaa}
                        class={unit.motto
                            ? 'min-h-[23px] pt-1'
                            : 'min-h-[23px] pt-1 text-[#aaaaaa]'}
                        wrap={13}
                        maxLines={3}
                    />
                {/if}
            </Border>
        {/if}
        {#if config.values['activity.point.display.enabled'] === true && unit.activityPoints !== undefined}
            <InfostandDivider />
            <p class="font-goldfish-bold">
                <FlashLabel
                    text={i18n.t(
                        'infostand.text.achievement_score',
                        'Achievement score',
                    )}
                    textStyle="bold_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    wrap={13}
                />
            </p>
            <p class="font-goldfish-bold">
                <FlashLabel
                    text={String(unit.activityPoints)}
                    textStyle="bold_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                />
            </p>
        {/if}
        {#if unit.carryItem}
            <InfostandDivider />
            <p>
                <FlashLabel
                    text={i18n.t('infostand.text.handitem', 'Carrying: %item%', {
                        item: i18n.t(
                            `handitem${unit.carryItem}`,
                            String(unit.carryItem),
                        ),
                    })}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    wrap={13}
                />
            </p>
        {/if}
        {#if config.values['relationship.status.enabled'] !== false && relationships.length}
            <InfostandDivider />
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
                    <FlashLabel
                        text={entry.name}
                        textStyle="regular_advanced"
                        onloadfont={loadFlashFont}
                        color={0xffffff}
                        class="min-w-0 flex-1"
                        truncate
                    />{#if entry.count > 1}<FlashLabel
                            text={`+${entry.count - 1}`}
                            textStyle="regular_advanced"
                            onloadfont={loadFlashFont}
                            color={0xffffff}
                            class="shrink-0"
                        />{/if}
                </div>
            {/each}
        {/if}
    </div>
</InfostandPanel>
