<script lang="ts">
    import { roomSettings } from './settings/roomSettings.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import NavigatorRoomSettings from './components/NavigatorRoomSettings.svelte';
    import { roomSettingsLayout } from './roomSettingsLayout.generated';
</script>

<FloatingPanel
    id="roomSettings"
    variant={3}
    width={roomSettingsLayout.width}
    height={roomSettingsLayout.height}
    title={i18n.t('navigator.roomsettings', 'Room settings')}
    onclose={() => roomSettings.closeRoomSettings()}
    contentHorizontalInset={0}
>
    {#if roomSettings.roomSettings}
        {#key roomSettings.roomSettings}
            <NavigatorRoomSettings settings={roomSettings.roomSettings} />
        {/key}
    {:else}
        <p class="p-4 text-xs text-black" role="status">
            {roomSettings.roomSettingsErrorCode !== undefined
                ? i18n.t(
                      'navigator.roomsettings.error.owner',
                      'Unable to load room settings. Only the owner can edit this room.',
                  )
                : i18n.t('generic.loading', 'Loading...')}
        </p>
    {/if}
</FloatingPanel>
