import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

import { windows } from '../../windows.state.svelte';
import type { RoomPolicyModule } from './RoomPolicy';

/*
 * Wheel zoom anchored at the pointer, viewport re-centring, and the glide that keeps a
 * followed object on screen. Drag panning is not here — it lives in the renderer's
 * Picker, and the glide below is the only thing in this file that moves the offset.
 */

// glide factor toward the follow target (legacy adjustCamera eased this with a sine)
const FOLLOW_SPEED = 0.15;

// legacy active-zone margins as viewport fractions, each capped in pixels so the dead
// zone stays a dead zone on a 4K canvas
const MARGIN_X = 0.2;
const MARGIN_X_CAP = 100;
const MARGIN_TOP = 0.35;
const MARGIN_BOTTOM = 0.2;
const MARGIN_Y_CAP = 150;

/*
 * Who the camera follows. Deliberately not reactive: the frame callback samples it every
 * tick and per-frame work never touches reactivity (CLAUDE.md rule 6). Nothing writes
 * it yet, exactly as in legacy where setTarget had no callers.
 */
class RoomCameraFollow {
    objectId = -1;
    category: RoomObjectCategoryEnum = RoomObjectCategoryEnum.Minimum;

    follow(category: RoomObjectCategoryEnum, objectId: number): void {
        this.category = category;
        this.objectId = objectId;
    }

    stop(): void {
        this.objectId = -1;
    }
}

export const roomCameraFollow = new RoomCameraFollow();

export const roomCameraPolicy: RoomPolicyModule = ctx => {
    const stage = ctx.stage;
    const camera = stage.camera;

    // the singleton outlives the room, so a new visit must not inherit the last target
    roomCameraFollow.stop();

    ctx.on('wheel', ({ deltaY, screen }) => {
        // horizontal trackpad scroll arrives as deltaY 0, which a `< 0 ? in : out` test
        // would read as a zoom-out
        if (!deltaY) return;

        if (deltaY < 0) camera.zoomIn(screen.x, screen.y);
        else camera.zoomOut(screen.x, screen.y);
    });

    // per-visit frame state: plain locals, never reached through a proxy. The dead zone
    // is resolved to pixels here so the frame path costs four compares.
    let width = 0;
    let height = 0;
    let zoneLeft = 0;
    let zoneRight = 0;
    let zoneTop = 0;
    let zoneBottom = 0;

    let insetBottom = 0;

    ctx.onFrame(() => {
        // the stage bus outlives the room: a disposed stage still gets ticked here until
        // RoomPolicy.dispose() runs
        if (stage.disposed) return;

        // an overlay band (the wired editor) covers the bottom of the canvas; the camera
        // keeps the room centred in what is left. Sampled per frame, written on change only.
        if (windows.bottomInset !== insetBottom) {
            insetBottom = windows.bottomInset;
            camera.setInsetBottom(insetBottom);
        }

        const viewport = camera.viewport;

        if (!viewport) return;

        if (viewport.width !== width || viewport.height !== height) {
            width = viewport.width;
            height = viewport.height;
            zoneLeft = Math.min(width * MARGIN_X, MARGIN_X_CAP);
            zoneRight = width - zoneLeft;
            zoneTop = Math.min(height * MARGIN_TOP, MARGIN_Y_CAP);
            zoneBottom = height - Math.min(height * MARGIN_BOTTOM, MARGIN_Y_CAP);

            // a resize keeps the auto-centred tile centred; a manual pan already cleared
            // the target, and that framing is the player's choice — it survives
            const target = camera.target;

            if (target) camera.centerOnTile(target.x, target.y, target.z);

            return;
        }

        const objectId = roomCameraFollow.objectId;

        if (objectId < 0) return;

        // handles die with their object: look one up per frame, never retain it
        const handle = stage.objects.get(roomCameraFollow.category, objectId);

        if (!handle) return;

        const location = handle.location;
        const point = camera.tileToScreen(location.x, location.y, location.z);

        if ((point.x >= zoneLeft) && (point.x <= zoneRight) && (point.y >= zoneTop) && (point.y <= zoneBottom)) return;

        // panBy clears the centre-on-tile target, so the glide and auto-centring can
        // never fight over the offset on the next frame
        camera.panBy(((width / 2) - point.x) * FOLLOW_SPEED, ((height / 2) - point.y) * FOLLOW_SPEED);
    });
};
