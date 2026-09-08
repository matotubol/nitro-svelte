<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { roomEntry } from '#base/features/room/roomEntry.state.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';

    /*
     * `GuestRoomDoorbell` and `GuestRoomPasswordInput` folded into one prompt: both gate
     * the same connect, they just ask for different things first.
     *
     * Mounted unconditionally by MainView rather than by the navigator — the server
     * forwards players into locked rooms with every window closed.
     */

    const target = $derived(roomEntry.doorRoom);
    const phase = $derived(roomEntry.doorPhase);

    // a failed attempt re-opens the password box: retrying is the whole point
    const isPassword = $derived(phase === 'password' || phase === 'wrongPassword');
    const isWaiting = $derived(phase === 'ringing' || phase === 'waiting');

    const message = $derived.by(() => {
        switch (phase) {
            case 'password':
                return i18n.t('navigator.password.title', 'This room needs a password');
            case 'wrongPassword':
                return i18n.t(
                    'navigator.password.retryenter',
                    'Wrong password, try again',
                );
            case 'noAnswer':
                return i18n.t(
                    'navigator.doorbell.no.answer',
                    'Nobody answered the door',
                );
            case 'unavailable':
                return i18n.t(
                    'navigator.roomdoesnotexist',
                    'That room is not available right now',
                );
            default:
                return i18n.t(
                    'navigator.doorbell.waiting.for.answer',
                    'Waiting for someone to let you in...',
                );
        }
    });

    let password = $state('');

    /* A prompt for a different room never inherits the previous attempt's password. */
    $effect(() => {
        void target?.roomId;

        password = '';
    });

    const submit = () => roomEntry.submitPassword(isPassword ? password : '');
</script>

{#if roomEntry.isPrompting && target}
    <ModalDialog title={target.name} width={280} onclose={() => roomEntry.clearDoor()}>
        <p class="message">{message}</p>

        {#if isPassword}
            <input
                class="nitro-field"
                type="password"
                aria-label={i18n.t('navigator.password.title', 'Password')}
                bind:value={password}
                onkeydown={event => event.key === 'Enter' && submit()}
            />
        {/if}

        {#snippet actions()}
            <button
                type="button"
                class="nitro-button"
                onclick={() => roomEntry.clearDoor()}
            >
                {i18n.t('generic.cancel', 'Cancel')}
            </button>
            {#if isPassword}
                <button
                    type="button"
                    class="nitro-button nitro-button-primary"
                    onclick={submit}
                >
                    {i18n.t('navigator.password.enter', 'Enter')}
                </button>
            {:else if !isWaiting}
                <button
                    type="button"
                    class="nitro-button nitro-button-primary"
                    onclick={submit}
                >
                    {i18n.t('navigator.doorbell.button.ring.again', 'Ring again')}
                </button>
            {/if}
        {/snippet}
    </ModalDialog>
{/if}

<style>
    .message {
        margin: 0 0 8px;
    }
</style>
