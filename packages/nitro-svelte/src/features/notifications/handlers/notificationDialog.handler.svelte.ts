import {
    InfoFeedEnableMessage,
    NotificationDialogMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { notifications } from '../notifications.state.svelte';

export function notificationDialogHandler(): void {
    listen(NotificationDialogMessage, packet => notifications.receiveDialog(packet));
    listen(InfoFeedEnableMessage, data => {
        notifications.bubblesEnabled = data.enabled;
    });
    $effect(() => {
        const unsubscribe = connectionScope.onReset(() => notifications.clear());
        return () => {
            unsubscribe();
            notifications.clear();
        };
    });
}
