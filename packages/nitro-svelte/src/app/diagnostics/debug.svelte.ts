import { GetNitroStage } from '@nitrodevco/nitro-renderer';

import { boot } from '#base/runtime/boot/boot.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { config } from '#base/runtime/config/config.state.svelte';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { room } from '#base/features/room/api';
import { user } from '#base/features/user/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { droppedPackets, packetLog } from '../../runtime/diagnostics/packetLog';

/*
 * Console diagnostics: window.nitroDebug in the browser console.
 *   nitroDebug.packets(50)  — table of the last 50 wire packets
 *   nitroDebug.state()      — snapshot of boot/socket/domain state
 *   nitroDebug.boot()       — boot phase timings (performance measures)
 *   nitroDebug.enterRoom(id) — send the room-entry composer by hand
 *   nitroDebug.stage()      — active room scene/camera snapshot
 */
export const installDebugTools = (): void => {
    (window as unknown as Record<string, unknown>).nitroDebug = {
        packets: (count = 50) => {
            console.table(packetLog.dump().slice(-count));
        },
        dropped: () => {
            console.table(droppedPackets.dump());
        },
        state: () => ({
            boot: {
                phase: boot.phase,
                error: boot.error,
                isAvatarReady: boot.isAvatarReady,
            },
            socket: {
                phase: socket.phase,
                epoch: socket.epoch,
                reconnectAttempt: socket.reconnectAttempt,
            },
            user: $state.snapshot(user.info),
            room: {
                phase: room.phase,
                id: room.id,
                isOwner: room.isOwner,
                hasStage: !!room.stage,
            },
            windows: $state.snapshot(windows.visible),
            readiness: {
                i18n: i18n.isReady,
                furniData: furniData.isReady,
                product: furniData.productReady,
            },
            configKeys: Object.keys(config.values).length,
        }),
        // the live stage, for poking at the renderer from the console
        get engine() {
            return GetNitroStage();
        },
        // is the room in the render tree, and is the camera looking at it
        stage: () => {
            const active = GetNitroStage().activeRoom;

            if (!active) return { activeRoom: null };

            const scene = active.scene;

            return {
                roomId: active.id,
                frameStamp: active.frameStamp,
                objects: active.objects.all().length,
                // the camera offset lives on scene.world, not on the root container
                camera: { x: scene.cameraOffsetX, y: scene.cameraOffsetY },
                viewport: {
                    width: scene.viewport.width,
                    height: scene.viewport.height,
                },
                layers: {
                    planes: scene.planeLayer.children.length,
                    objects: scene.objectLayer.children.length,
                    cursor: scene.cursorLayer.children.length,
                },
                attached: !!scene.container.parent,
                visible: scene.container.visible,
            };
        },
        // isolates a bad URL param from a broken entry pipeline
        enterRoom: (roomId: number) => room.enter(roomId),
        leaveRoom: () => room.leave(),
        boot: () => {
            console.table(
                performance
                    .getEntriesByType('measure')
                    .filter(entry => entry.name.startsWith('nitro:boot:'))
                    .map(entry => ({
                        phase: entry.name.replace('nitro:boot:', ''),
                        ms: Math.round(entry.duration),
                    })),
            );
        },
    };
};
