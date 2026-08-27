import type { IncomingPacketConstructor } from '@nitrodevco/nitro-api';

import { socket } from './socket.svelte';

/*
 * Subscribe to an incoming packet for the lifetime of the calling component. Must be
 * called during component init (it owns an $effect). `enabled` is a getter so callers can
 * pass reactive conditions: `listen(RoomChatMessage, onChat, () => inRoom)`.
 */
export const listen = <T extends object,>(
    packet: IncomingPacketConstructor<T>,
    handler: (data: T) => void,
    enabled: () => boolean = () => true,
): void => {
    $effect(() => {
        if (!enabled()) return;

        return socket.subscribe(packet, handler);
    });
};
