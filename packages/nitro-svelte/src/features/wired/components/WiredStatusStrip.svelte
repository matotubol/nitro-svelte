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
    <header>
        <h3>{i18n.t('wired.status', 'Runtime')}</h3>
        <button type="button" onclick={() => wired.refreshStatus()}>
            {i18n.t('wired.status.refresh', 'Check')}
        </button>
    </header>

    {#if status}
        <p class="counters">
            {status.queuedEvents} queued · {status.liveJobs} jobs · {status.firingsRun}
            run · {status.firingsRefused} refused · {status.breakersOpened} breakers
        </p>

        <ul>
            {#each status.programs as program (program.name)}
                <li>
                    {program.name}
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
    {/if}
</section>

<style>
    .status {
        flex: none;
    }

    header {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    h3 {
        margin: 0 0 4px;
        font-size: 12px;
        font-weight: 700;
    }

    header button {
        padding: 1px 6px;
        border: 0;
        border-radius: 3px;
        background: var(--color-neutral-700);
        color: white;
        cursor: pointer;
    }

    .counters {
        margin: 0 0 4px;
        opacity: 0.7;
    }

    ul {
        display: flex;
        margin: 0;
        flex-direction: column;
        gap: 2px;
        padding: 0;
        list-style: none;
    }

    .schedule {
        opacity: 0.6;
    }

    .breaker {
        color: #ff8a80;
    }
</style>
