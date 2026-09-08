<script lang="ts">
    import { NavigatorSearchFilterType } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import SearchInput from '#base/ui/controls/SearchInput.svelte';

    import { navigator } from '../navigator.state.svelte';

    /** The `item_array` on `filter_type_drop_menu`, in the order flash lists it. */
    const FILTER_OPTIONS: [NavigatorSearchFilterType, string, string][] = [
        [NavigatorSearchFilterType.Anything, 'navigator.filter.anything', 'Anything'],
        [NavigatorSearchFilterType.RoomName, 'navigator.filter.room.name', 'Room name'],
        [NavigatorSearchFilterType.Owner, 'navigator.filter.owner', 'Owner'],
        [NavigatorSearchFilterType.Tag, 'navigator.filter.tag', 'Tag'],
        [NavigatorSearchFilterType.Group, 'navigator.filter.group', 'Group'],
    ];

    // Local control state: the box is edited per keystroke and only reaches the domain on
    // submit. Seeded from state, then resynced below whenever the server answers with a
    // different filter than the one on screen.
    let text = $state(navigator.filterText);
    let type = $state(navigator.filterType);
    let lastFilteringData = navigator.filteringData;

    /*
     * A quick link or a drill-down changes the running filter behind our back, so the box
     * resyncs when the server echoes a different one. Keyed on `filteringData` — the raw
     * string the search actually ran with — so typing is never clobbered by a resync of
     * the same filter.
     */
    $effect(() => {
        if (navigator.filteringData === lastFilteringData) return;

        lastFilteringData = navigator.filteringData;
        text = navigator.filterText;
        type = navigator.filterType;
    });

    const submit = () => navigator.searchWithFilter(type, text);

    const changeType = (event: Event) => {
        type = Number((event.currentTarget as HTMLSelectElement).value);

        navigator.searchWithFilter(type, text);
    };
</script>

<div class="relative h-full">
    <select
        class="text-style-u-regular absolute top-[10px] left-1 h-6 w-[116px] shrink-0 rounded border border-[#999] bg-white py-0 pr-5 pl-1 text-black"
        aria-label={i18n.t('navigator.filter.anything', 'Anything')}
        value={type}
        onchange={changeType}
    >
        {#each FILTER_OPTIONS as [value, key, fallback] (value)}
            <option {value}>{i18n.t(key, fallback)}</option>
        {/each}
    </select>

    <div class="absolute top-[10px] left-[133px] w-[235px]">
        <SearchInput
            variant={4}
            bind:value={text}
            placeholder={i18n.t(
                'navigator.filter.input.placeholder',
                'filter rooms by...',
            )}
            onsubmit={submit}
            onclear={() => navigator.searchWithFilter(type, '')}
        />
    </div>

    <!-- `setTextAndSearchModeFromFilter` only reveals the refresh button once there is
         something to re-run -->
    {#if navigator.filterText.length}
        <Button
            variant={5}
            tint="#7cc561"
            type="button"
            class="absolute top-[10px] left-[375px] flex h-[23px] w-[25px] shrink-0 cursor-pointer items-center justify-center"
            aria-label={i18n.t('navigator.refresh', 'Refresh')}
            onclick={() => navigator.refresh()}
        >
            <span class="habbo-icon icon-nav-refresh"></span>
        </Button>
    {/if}
</div>
