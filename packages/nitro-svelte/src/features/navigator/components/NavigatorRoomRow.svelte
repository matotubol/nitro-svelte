<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { roomEntry } from '#base/features/room/api';
    import { NAVIGATOR_SKIN } from '../navigatorSkin';
    import Border from '#base/ui/surfaces/Border.svelte';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import { navigator } from '../navigator.state.svelte';
    import { navigatorInfoAnchor } from '../navigatorInfoAnchor';
    import type { NavigatorRoom } from '../navigatorRoom';
    import { navigatorDoorModeIcon } from '../navigatorRoom';
    import NavigatorUserCount from './NavigatorUserCount.svelte';

    const { room, index }: { room: NavigatorRoom; index: number } = $props();
    const doorIcon = $derived(navigatorDoorModeIcon(room.doorMode));
</script>

<Border
    variant={3}
    tint={NAVIGATOR_SKIN.rowTints[index % 2]}
    class="flex h-5 shrink-0 items-center gap-0.5 pr-1.5 {NAVIGATOR_SKIN.text}"
>
    <RegionButton
        class="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1 text-left"
        title={room.name}
        onclick={() => roomEntry.visit(room)}
        onpointerenter={event =>
            navigator.previewInfoRoom(
                room,
                navigatorInfoAnchor(event.currentTarget as HTMLButtonElement, 'row'),
            )}
    >
        <NavigatorUserCount population={room.population} playersMax={room.playersMax} />
        <FlashLabel
            text={room.name}
            textStyle="u_regular"
            onloadfont={loadFlashFont}
            class="min-w-0 flex-1 leading-4"
            truncate
        />
        <span class="flex w-[33px] shrink-0 items-center gap-px">
            <span class="grid size-4 place-items-center">
                {#if doorIcon}<span class="habbo-icon {doorIcon}"></span>{/if}
            </span>
            <span class="grid size-4 place-items-center">
                {#if room.groupBadgeCode.length}
                    <span class="habbo-icon icon-navigator-room-group"></span>
                {/if}
            </span>
        </span>
    </RegionButton>
    <RegionButton
        class="grid size-[18px] shrink-0 cursor-pointer place-items-center"
        aria-label={`Room info: ${room.name}`}
        onclick={event =>
            navigator.toggleInfoRoom(
                room,
                navigatorInfoAnchor(event.currentTarget as HTMLButtonElement),
            )}
        onpointerenter={event =>
            navigator.previewInfoRoom(
                room,
                navigatorInfoAnchor(event.currentTarget as HTMLButtonElement),
            )}
        onfocus={event =>
            navigator.previewInfoRoom(
                room,
                navigatorInfoAnchor(event.currentTarget as HTMLButtonElement),
            )}
    >
        <span class="habbo-icon icon-navigator-info"></span>
    </RegionButton>
</Border>
