<script lang="ts">
    import { NavigatorSearchFilterType } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import SearchInput from '#base/ui/controls/SearchInput.svelte';
    import Select from '#base/ui/controls/Select.svelte';
    import { regionStyle } from '#base/ui/layout/layout';

    import { navigatorLayout } from '../layouts/navigatorLayout';
    import { navigator } from '../navigator.state.svelte';

    /** The `item_array` on `filter_type_drop_menu`, in the order flash lists it. */
    const FILTER_OPTIONS: [NavigatorSearchFilterType, string, string][] = [
        [NavigatorSearchFilterType.Anything, 'navigator.filter.anything', 'Anything'],
        [NavigatorSearchFilterType.RoomName, 'navigator.filter.room.name', 'Room name'],
        [NavigatorSearchFilterType.Owner, 'navigator.filter.owner', 'Owner'],
        [NavigatorSearchFilterType.Tag, 'navigator.filter.tag', 'Tag'],
        [NavigatorSearchFilterType.Group, 'navigator.filter.group', 'Group'],
    ];

    const options = $derived(
        FILTER_OPTIONS.map(([value, key, fallback]) => ({
            value,
            label: i18n.t(key, fallback),
        })),
    );
    const { search } = navigatorLayout;
    const bounds = navigatorLayout.regions.search;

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

    const changeType = (value: NavigatorSearchFilterType) => {
        type = value;
        navigator.searchWithFilter(type, text);
    };
</script>

<div class="relative h-full">
    <div style={regionStyle(bounds, search.filter)}>
        <Select
            {options}
            label={i18n.t('navigator.tooltip.filter.type', 'Search filter')}
            value={type}
            onchange={changeType}
        />
    </div>

    <div style={regionStyle(bounds, search.input)}>
        <SearchInput
            variant={search.input.skin}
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
            variant={search.refresh.skin}
            tint={search.refresh.tint}
            type="button"
            class="flex shrink-0 cursor-pointer items-center justify-center"
            style={regionStyle(bounds, search.refresh)}
            aria-label={i18n.t('navigator.refresh', 'Refresh')}
            onclick={() => navigator.refresh()}
        >
            <span class="habbo-icon icon-nav-refresh"></span>
        </Button>
    {/if}
</div>
