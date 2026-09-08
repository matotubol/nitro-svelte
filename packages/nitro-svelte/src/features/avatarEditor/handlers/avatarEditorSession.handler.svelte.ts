import { untrack } from 'svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { boot } from '#base/runtime/boot/boot.svelte';
import { avatarEditor } from '../avatarEditor.state.svelte';

export function avatarEditorSessionHandler(): void {
    $effect(() => {
        const epoch = socket.epoch;
        if (socket.phase !== 'ready' || !boot.isAvatarReady) return;
        untrack(() => {
            if (epoch === socket.epoch) avatarEditor.begin();
        });
    });
}
