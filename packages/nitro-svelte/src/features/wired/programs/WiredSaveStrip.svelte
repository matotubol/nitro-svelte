<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    /*
     * Where the program stands against the room, in a few words (C5): saved and which
     * version, saving, queued, what needs fixing, or who saved over it and the two ways
     * out. Never a sentence that restates the obvious (D-E24).
     */
    const open = $derived(wired.open);
    const programProblems = $derived(
        wired.refusals
            .filter(refusal => refusal.nodeKey === '')
            .map(refusal => refusal.message),
    );
    const toFix = $derived(wired.problems.length + wired.refusals.length);

    const text = $derived.by(() => {
        if (!open) return '';

        switch (wired.saveState) {
            case 'saving':
                return i18n.t('wired.save.saving', 'Saving');
            case 'queued':
                return i18n.t('wired.save.queued', 'Saving soon');
            case 'denied':
                return i18n.t('wired.save.denied', 'No rights here');
            case 'refused':
                return (
                    programProblems[0] ??
                    i18n.t('wired.save.tofix', '%count% to fix', {
                        count: String(toFix),
                    })
                );
            case 'conflict':
                return '';
            default:
                if (open.dirty) return i18n.t('wired.save.unsaved', 'Not saved');

                return open.id > 0
                    ? i18n.t('wired.save.saved', 'Saved · v%version%', {
                          version: String(open.serverVersion),
                      })
                    : '';
        }
    });
</script>

{#if wired.changedBy || wired.saveState === 'conflict'}
    <span class="strip conflict">
        <span>
            {i18n.t('wired.save.conflict', '%name% saved this', {
                name: wired.changedBy?.name ?? '',
            })}
        </span>
        <button type="button" class="nitro-button" onclick={() => wired.reloadTheirs()}>
            {i18n.t('wired.save.reload', 'Reload theirs')}
        </button>
        <button type="button" class="nitro-button" onclick={() => wired.keepMine()}>
            {i18n.t('wired.save.keep', 'Keep mine')}
        </button>
    </span>
{:else if text}
    <span
        class="strip"
        class:trouble={wired.saveState === 'refused' || wired.saveState === 'denied'}
    >
        {text}
    </span>
{/if}

<style>
    .strip {
        display: flex;
        align-items: center;
        gap: 6px;
        color: rgb(255 255 255 / 0.6);
        white-space: nowrap;
    }

    .strip.trouble {
        color: #ff9a8b;
    }

    .conflict {
        color: #ffd23f;
    }
</style>
