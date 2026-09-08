<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { roomEntry } from '#base/features/room/roomEntry.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';

    /*
     * The answerer's half of the doorbell: everyone with rights in the room sees who is
     * knocking, and the first answer settles it for all of them — the server echoes the
     * outcome back so every copy of this widget clears together.
     *
     * A stage overlay rather than a modal: the room stays usable while somebody waits at
     * the door, so this parks in the corner instead of covering the screen.
     */
</script>

{#if roomEntry.knocks.length}
    <section class="doorbell" style:z-index={windows.modalZIndex}>
        <header class="head">
            <span class="title">{i18n.t('navigator.doorbell.title', 'Doorbell')}</span>
            <button
                type="button"
                class="dismiss"
                aria-label={i18n.t('generic.close', 'Close')}
                onclick={() => roomEntry.clearKnocks()}
            >
                ✕
            </button>
        </header>

        <ul class="knocks">
            {#each roomEntry.knocks as name (name)}
                <li class="knock">
                    <span class="name" title={name}>{name}</span>
                    <button
                        type="button"
                        class="nitro-button nitro-button-primary"
                        onclick={() => roomEntry.answerKnock(name, true)}
                    >
                        {i18n.t('navigator.doorbell.accept', 'Let in')}
                    </button>
                    <button
                        type="button"
                        class="nitro-button"
                        onclick={() => roomEntry.answerKnock(name, false)}
                    >
                        {i18n.t('navigator.doorbell.deny', 'Deny')}
                    </button>
                </li>
            {/each}
        </ul>
    </section>
{/if}

<style>
    .doorbell {
        position: absolute;
        top: 16px;
        right: 16px;
        width: 240px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 6px;
        background: rgb(38 37 34 / 0.98);
        color: #ffffff;
        box-shadow: 0 6px 18px rgb(0 0 0 / 0.5);
        pointer-events: auto;
    }

    .head {
        display: flex;
        height: var(--spacing-card-header-h);
        align-items: center;
        justify-content: space-between;
        padding: 0 8px;
    }

    .title {
        font-size: 13px;
        font-weight: 700;
    }

    .dismiss {
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.7);
        cursor: pointer;
    }

    .dismiss:hover {
        color: #ffffff;
    }

    .knocks {
        display: flex;
        margin: 0;
        max-height: 200px;
        flex-direction: column;
        gap: 4px;
        overflow-y: auto;
        padding: 0 8px 8px;
        list-style: none;
    }

    .knock {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .name {
        min-width: 0;
        flex: 1 1 auto;
        overflow: hidden;
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
