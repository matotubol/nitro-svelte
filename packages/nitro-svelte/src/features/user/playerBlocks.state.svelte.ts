import { SvelteSet } from 'svelte/reactivity';
import {
    BlockListInitComposer,
    BlockUserComposer,
    UnblockUserComposer,
    type BlockUserUpdateMessageType,
} from '@nitrodevco/nitro-packets';
import { socket } from '#base/runtime/net/socket.svelte';
import { user } from './user.state.svelte';

class PlayerBlocks {
    private readonly ids = new SvelteSet<number>();

    initialize() {
        socket.send(new BlockListInitComposer());
    }

    has(id: number) {
        return this.ids.has(id);
    }

    change(id: number, block: boolean) {
        if (id <= 0 || id === user.userId || block === this.has(id)) return;
        socket.send(
            block
                ? new BlockUserComposer({ userId: id })
                : new UnblockUserComposer({ userId: id }),
        );
    }

    receiveList(ids: number[]) {
        this.ids.clear();
        for (const id of ids) this.ids.add(id);
    }

    receiveUpdate({ userId, result }: BlockUserUpdateMessageType): boolean {
        if (result === 0) return this.ids.delete(userId);
        if (result !== 1 || this.ids.has(userId)) return false;
        this.ids.add(userId);
        return true;
    }

    reset() {
        this.ids.clear();
    }
}

export const playerBlocks = new PlayerBlocks();
