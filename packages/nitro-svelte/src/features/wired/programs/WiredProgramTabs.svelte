<script lang="ts">
    import { WiredProgramState } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    /*
     * One tab per program in the room (D-E18): the dot says whether it runs, the active
     * one is lifted, and clicking it again opens the program's own dialog. A program
     * another author created appears here off the next list, without a reload.
     */
    const activeId = $derived(wired.open?.id);

    const dotClass = (row: (typeof wired.tabs)[number]): string => {
        if (!row.enabled || row.id === 0) return 'off';
        if (
            row.state === WiredProgramState.Refused ||
            row.state === WiredProgramState.BreakerOpen
        )
            return 'trouble';

        return 'on';
    };

    const select = (id: number) => {
        if (id === activeId) wired.openProgramDialog();
        else wired.selectProgram(id);
    };
</script>

<div class="tabs" role="tablist" aria-label={i18n.t('wired.programs', 'Programs')}>
    {#each wired.tabs as row (row.id)}
        <button
            type="button"
            role="tab"
            class="tab"
            class:selected={row.id === activeId}
            aria-selected={row.id === activeId}
            onclick={() => select(row.id)}
        >
            <span class="dot {dotClass(row)}"></span>
            <span class="name">{row.name}</span>
        </button>
    {/each}

    <button
        type="button"
        class="tab add"
        aria-label={i18n.t('wired.program.new', 'New program')}
        disabled={wired.open?.id === 0}
        onclick={() => wired.createProgram()}
    >
        +
    </button>
</div>

<style>
    .tabs {
        display: flex;
        flex: none;
        align-items: flex-end;
        gap: 2px;
        padding: 4px 8px 0;
        overflow-x: auto;
        scrollbar-width: none;
    }

    .tab {
        display: flex;
        flex: none;
        align-items: center;
        gap: 5px;
        max-width: 160px;
        padding: 4px 8px 5px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-bottom: 0;
        border-radius: 4px 4px 0 0;
        background: rgb(0 0 0 / 0.25);
        color: rgb(255 255 255 / 0.6);
        font-size: 11px;
        line-height: 1;
        cursor: pointer;
    }

    .tab:hover {
        color: rgb(255 255 255 / 0.85);
    }

    .tab.selected {
        margin-bottom: -1px;
        padding-bottom: 6px;
        background: rgb(255 255 255 / 0.1);
        color: #ffffff;
        font-weight: 700;
    }

    .tab.add {
        padding: 4px 8px;
        font-weight: 700;
    }

    .tab:disabled {
        cursor: default;
        opacity: 0.4;
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .dot {
        width: 6px;
        height: 6px;
        flex: none;
        border-radius: 3px;
        background: rgb(255 255 255 / 0.25);
    }

    .dot.on {
        background: #5aa437;
    }

    .dot.trouble {
        background: #e0523e;
    }
</style>
