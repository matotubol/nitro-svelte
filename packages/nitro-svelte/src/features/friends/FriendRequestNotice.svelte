<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AlertDialog from '#base/ui/windows/AlertDialog.svelte';
    import { friends } from './friends.state.svelte';
    const name = $derived(friends.sentNotices[0]);
</script>

{#if friends.error || name}
    <AlertDialog
        appearance="simple"
        title={i18n.t(
            friends.error
                ? 'generic.alert.title'
                : 'friendlist.friendrequestsent.title',
            'Notice!',
        )}
        message={friends.error ||
            i18n.t(
                'friendlist.friendrequestsent.text',
                '%user_name% has been sent your friend request. They will be added to your Friends List if they accept it.',
                { user_name: name },
            )}
        onclose={() => friends.dismissRequestNotice()}
    />
{/if}
