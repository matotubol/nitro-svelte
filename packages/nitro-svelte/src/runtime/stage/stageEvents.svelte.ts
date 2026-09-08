import type {
    RoomEventName,
    RoomEventPayloads,
    RoomStage,
    StageEventName,
} from '@nitrodevco/nitro-renderer';
import { GetNitroStage } from '@nitrodevco/nitro-renderer';

/*
 * `room` is a getter so the effect re-subscribes when the active room changes (and
 * unsubscribes from the previous one). Must be called during component init.
 */
export const onRoomEvent = <K extends RoomEventName>(
    room: () => RoomStage | undefined,
    name: K,
    handler: (payload: RoomEventPayloads[K]) => void,
    enabled: () => boolean = () => true,
): void => {
    $effect(() => {
        const target = room();

        if (!target || !enabled()) return;

        return target.events.on(name, handler);
    });
};

/*
 * Stage-level events (per-frame DOM positioning, device loss). The 'frame' handler runs
 * outside Svelte reactivity by design — write to the DOM directly in it, never to $state.
 */
export const onStageEvent = (
    name: StageEventName,
    handler: () => void,
    enabled: () => boolean = () => true,
): void => {
    $effect(() => {
        if (!enabled()) return;

        return GetNitroStage().events.on(name, handler);
    });
};
