import { notifications, type Notification } from './notifications.state.svelte';
export const showNotification = (item: Notification): void => notifications.add(item);
