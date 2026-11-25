<script lang="ts">
    import { RoomDoorModeEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';

    import { roomEntry } from '../roomEntry.state.svelte';
    import {
        roomDoorLayout,
        roomEntryAlertLayout,
        roomPasswordLayout,
    } from './roomEntryLayout';

    const target = $derived(roomEntry.doorRoom);
    const phase = $derived(roomEntry.doorPhase);
    const isWaiting = $derived(phase === 'ringing' || phase === 'waiting');

    const cancel = () => roomEntry.clearDoor();
    const cancelLabel = $derived(i18n.t('generic.cancel', 'Cancel'));
    const passwordLabel = $derived(
        i18n.t('navigator.password.enter', 'Enter password:'),
    );
    const waitingMessage = $derived(
        i18n.t('navigator.doorbell.waiting', 'Waiting for someone to let you in…'),
    );

    let password = $state('');

    $effect(() => {
        void target?.roomId;
        void phase;
        password = '';
    });

    const submitPassword = () => roomEntry.submitPassword(password);
    const ringAgain = () => roomEntry.submitPassword('');
</script>

{#snippet actions(
    layout: typeof roomDoorLayout | typeof roomPasswordLayout,
    cancelText: string,
    confirmText: string,
    onconfirm?: () => void,
)}
    <div class="bg-[#eaece8]" style={regionStyle(layout, layout.actions)}>
        <button
            type="button"
            class="cursor-pointer truncate text-left underline focus-visible:outline-2"
            style={regionStyle(layout.actions, {
                ...layout.cancel,
                width: onconfirm
                    ? layout.cancel.width
                    : layout.actions.width - layout.cancel.x,
            })}
            onclick={cancel}
        >
            {cancelText}
        </button>
        {#if onconfirm}
            <Button
                variant={3}
                class="text-style-button-shiny-regular"
                style={regionStyle(layout.actions, {
                    ...layout.confirm,
                    width: Math.min(
                        layout.confirm.width,
                        layout.actions.width - layout.confirm.x,
                    ),
                })}
                onclick={onconfirm}
            >
                {confirmText}
            </Button>
        {/if}
    </div>
{/snippet}

{#if roomEntry.isPrompting && target}
    {#if phase === 'unavailable'}
        <ModalDialog
            title={i18n.t('navigator.title', 'Navigator')}
            width={roomEntryAlertLayout.width}
            height={roomEntryAlertLayout.height}
            variant={3}
            modal={false}
            draggable
            onclose={cancel}
        >
            <p
                class="text-style-u-regular"
                style={regionStyle(roomEntryAlertLayout, roomEntryAlertLayout.message)}
            >
                {i18n.t(
                    'navigator.roomdoesnotexist',
                    'That room is not available right now.',
                )}
            </p>
            <Button
                variant={3}
                class="text-style-button-shiny-regular"
                style={regionStyle(roomEntryAlertLayout, roomEntryAlertLayout.confirm)}
                onclick={cancel}
            >
                {i18n.t('generic.ok', 'OK')}
            </Button>
        </ModalDialog>
    {:else if phase === 'password' || phase === 'wrongPassword' || target.doorMode === RoomDoorModeEnum.Password}
        <ModalDialog
            title={i18n.t('navigator.password.title', 'Password required')}
            width={roomPasswordLayout.width}
            height={roomPasswordLayout.height}
            position={roomPasswordLayout.position}
            variant={3}
            modal={false}
            draggable
            onclose={cancel}
        >
            <div class="text-style-u-regular leading-4">
                <p
                    class="text-style-u-bold truncate"
                    title={target.name}
                    style={regionStyle(roomPasswordLayout, roomPasswordLayout.name)}
                >
                    {target.name}
                </p>
                <p style={regionStyle(roomPasswordLayout, roomPasswordLayout.message)}>
                    {isWaiting
                        ? i18n.t('navigator.password.waiting', 'Waiting for the room…')
                        : phase === 'wrongPassword'
                          ? i18n.t(
                                'navigator.password.retryinfo',
                                'Wrong password. Please try again.',
                            )
                          : i18n.t(
                                'navigator.password.info',
                                'You need a password to enter this room.',
                            )}
                </p>
                {#if !isWaiting}
                    <label
                        for="room-entry-password"
                        style={regionStyle(
                            roomPasswordLayout,
                            roomPasswordLayout.label,
                        )}
                    >
                        {passwordLabel}
                    </label>
                    <input
                        id="room-entry-password"
                        type="password"
                        class="border border-black bg-white px-0.5 focus-visible:outline-2"
                        style={regionStyle(
                            roomPasswordLayout,
                            roomPasswordLayout.input,
                        )}
                        bind:value={password}
                        onkeydown={event => event.key === 'Enter' && submitPassword()}
                    />
                {/if}
                {@render actions(
                    roomPasswordLayout,
                    cancelLabel,
                    i18n.t('navigator.password.button.try', 'Try'),
                    isWaiting ? undefined : submitPassword,
                )}
            </div>
        </ModalDialog>
    {:else}
        <ModalDialog
            title={i18n.t('navigator.doorbell.title', 'Doorbell')}
            width={roomDoorLayout.width}
            height={roomDoorLayout.height}
            position={roomDoorLayout.position}
            variant={3}
            modal={false}
            draggable
            onclose={cancel}
        >
            <div class="text-style-u-regular leading-4">
                <p
                    class="text-style-u-bold truncate"
                    title={target.name}
                    style={regionStyle(roomDoorLayout, roomDoorLayout.name)}
                >
                    {target.name}
                </p>
                <p style={regionStyle(roomDoorLayout, roomDoorLayout.message)}>
                    {phase === 'noAnswer'
                        ? i18n.t(
                              'navigator.doorbell.no.answer',
                              'Nobody answered the door.',
                          )
                        : waitingMessage}
                </p>
                {@render actions(
                    roomDoorLayout,
                    isWaiting
                        ? i18n.t(
                              'navigator.doorbell.button.cancel.entering',
                              'Cancel entering',
                          )
                        : cancelLabel,
                    i18n.t('navigator.doorbell.button.ring.again', 'Ring again'),
                    isWaiting ? undefined : ringAgain,
                )}
            </div>
        </ModalDialog>
    {/if}
{/if}
