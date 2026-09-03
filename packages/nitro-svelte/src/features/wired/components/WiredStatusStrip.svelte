<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    /*
     * What the room's runtime is doing, on request. A snapshot taken on the room's own
     * turn — there is no subscription, so it is asked for and never polled.
     */
    const status = $derived(wired.status);
</script>

<section class="status">
    <header class="section-head">
        <span class="caption">{i18n.t('wired.status', 'Runtime')}</span>
        <button type="button" class="control" onclick={() => wired.refreshStatus()}>
            {i18n.t('wired.status.refresh', 'Check')}
        </button>
    </header>

    {#if status}
        <div class="frame">
            <p class="counters">
                {status.queuedEvents} queued · {status.liveJobs} jobs · {status.firingsRun}
                run · {status.firingsRefused} refused · {status.breakersOpened} breakers
            </p>

            <ul>
                {#each status.programs as program (program.name)}
                    <li>
                        <span class="name">{program.name}</span>
                        <span class="schedule">{program.schedule}</span>
                        {#if program.breakerOpen}
                            <span class="breaker">
                                {i18n.t('wired.status.breaker', 'breaker open for')}
                                {program.openForTicks}
                            </span>
                        {/if}
                    </li>
                {/each}
            </ul>
        </div>
    {/if}
</section>

<style>
    .status {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 4px;
    }

    .section-head {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 2px 2px 2px 0;
    }

    .caption {
        min-width: 0;
        flex: 1 1 auto;
        color: rgb(255 255 255 / 0.85);
        font-size: 11px;
        font-weight: 700;
    }

    .control {
        flex: none;
        padding: 1px 2px;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        font-size: 11px;
        opacity: 0.6;
    }

    .control:hover {
        opacity: 1;
    }

    .frame {
        padding: 4px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.2);
    }

    .counters {
        margin: 0 0 3px;
        color: rgb(255 255 255 / 0.6);
        font-size: 10px;
        line-height: 13px;
    }

    ul {
        display: flex;
        margin: 0;
        flex-direction: column;
        gap: 1px;
        padding: 0;
        list-style: none;
    }

    li {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 11px;
    }

    .name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .schedule {
        flex: none;
        color: rgb(255 255 255 / 0.5);
        font-size: 10px;
    }

    .breaker {
        flex: none;
        color: #ff8a80;
        font-size: 10px;
    }
</style>
