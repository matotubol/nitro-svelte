import { notifications, type Notification } from './notifications.state.svelte';
export const showNotification = (item: Notification): void => notifications.add(item);

export function notifyFurniturePlacementDenied(): void {
    notifications.receiveDialog({
        type: 'furni_placement_error',
        parameters: { display: 'BUBBLE', message: '${room.error.cant_set_not_owner}' },
    });
}
