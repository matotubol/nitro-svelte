import type { NotificationDialogMessageType } from '@nitrodevco/nitro-packets';
import { followInternalLink } from '#base/features/navigation/api';
import { resolveNotificationDialog } from './resolveNotificationDialog';

export type NotificationIcon = { badgeCode: string } | { imageUrl: string };
export type Notification = {
    message: string;
    icon?: NotificationIcon;
    onOpen?: () => void;
};
export type NotificationItem = Notification & { id: number };
export type NotificationDialogItem = ReturnType<typeof resolveNotificationDialog> & {
    id: number;
};

class NotificationsState {
    items = $state.raw<NotificationItem[]>([]);
    dialogs = $state.raw<NotificationDialogItem[]>([]);
    bubblesEnabled = true;
    private nextId = 1;

    add(notification: Notification): void {
        if (!this.bubblesEnabled) return;
        this.items = [...this.items, { ...notification, id: this.nextId++ }];
    }
    dismiss(id: number): void {
        this.items = this.items.filter(item => item.id !== id);
    }
    receiveDialog(packet: NotificationDialogMessageType): void {
        const dialog = resolveNotificationDialog(packet);
        if (dialog.mode === 'bubble') {
            const { message, imageUrl, link } = dialog;
            this.add({
                message,
                icon: imageUrl ? { imageUrl } : undefined,
                onOpen:
                    link?.kind === 'event'
                        ? () => followInternalLink(link.path)
                        : undefined,
            });
        } else {
            this.dialogs = [...this.dialogs, { ...dialog, id: this.nextId++ }];
        }
    }
    dismissDialog(id: number): void {
        this.dialogs = this.dialogs.filter(dialog => dialog.id !== id);
    }
    clear(): void {
        this.bubblesEnabled = true;
        this.items = [];
        this.dialogs = [];
    }
}
export const notifications = new NotificationsState();
