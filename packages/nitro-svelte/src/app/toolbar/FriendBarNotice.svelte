<script lang="ts">
    import { friends } from '#base/core/friends/friends.state.svelte';
    import { i18n } from '#base/core/i18n.state.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import Button from '#base/ui/controls/Button.svelte';
</script>

{#if friends.findResult !== null || friends.followError}
    <ModalDialog
        variant={3}
        title={friends.followError
            ? i18n.t('friendbar.follow.error.title', 'Visit friend')
            : friends.findResult
              ? i18n.t('friendbar.find.success.title', 'Find Friends')
              : i18n.t('friendbar.find.error.title', 'Find Friends')}
        onclose={() => friends.dismissBarNotice()}
    >
        <p>
            {friends.followError
                ? i18n.t(
                      'friendbar.follow.error',
                      'Your friend cannot be visited right now.',
                  )
                : friends.findResult
                  ? i18n.t(
                        'friendbar.find.success.text',
                        'A room has been found. Time to meet new friends!',
                    )
                  : i18n.t(
                        'friendbar.find.error.text',
                        'No suitable room was found. Please try again later.',
                    )}
        </p>
        {#snippet actions()}<Button onclick={() => friends.dismissBarNotice()}
                >{i18n.t('generic.ok', 'OK')}</Button
            >{/snippet}
    </ModalDialog>
{/if}
