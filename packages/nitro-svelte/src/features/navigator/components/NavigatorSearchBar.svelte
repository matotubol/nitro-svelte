<script lang="ts">
    import { NavigatorSearchFilterType } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import SearchInput from '#base/ui/SearchInput.svelte';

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

<div class="search-bar">
    <select
        class="nitro-field filter-type"
        aria-label={i18n.t('navigator.filter.anything', 'Anything')}
        value={type}
        onchange={changeType}
    >
        {#each FILTER_OPTIONS as [value, key, fallback] (value)}
            <option {value}>{i18n.t(key, fallback)}</option>
        {/each}
    </select>

    <div class="field">
        <SearchInput
            bind:value={text}
            placeholder={i18n.t('navigator.filter.input.placeholder', 'filter rooms by...')}
            onsubmit={submit}
            onclear={() => navigator.searchWithFilter(type, '')}
        />
    </div>

    <!-- `setTextAndSearchModeFromFilter` only reveals the refresh button once there is
         something to re-run -->
    {#if navigator.filterText.length}
        <button
            type="button"
            class="refresh"
            aria-label={i18n.t('navigator.refresh', 'Refresh')}
            onclick={() => navigator.refresh()}
        >
            <span class="habbo-icon icon-nav-refresh"></span>
        </button>
    {/if}
</div>

<style>
    .search-bar {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 4px;
    }

    .filter-type {
        width: 90px;
        flex: 0 0 auto;
    }

    .field {
        min-width: 0;
        flex: 1 1 auto;
    }

    .refresh {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        padding: 3px 4px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: #7cc561;
        cursor: pointer;
    }

    .refresh:hover {
        background: #8fd473;
    }
</style>
