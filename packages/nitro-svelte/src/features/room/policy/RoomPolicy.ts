import type {
    RoomEventName,
    RoomEventPayloads,
    RoomStage,
} from '@nitrodevco/nitro-renderer';
import { GetNitroStage, GetRenderer } from '@nitrodevco/nitro-renderer';

import { Disposer } from '#base/lib/Disposer';

/*
 * Room behaviour for one visit, owned by RoomState — see CONTRIBUTION.md "A feature's
 * shape". A module is a plain function handed a context; it never stores an
 * unsubscriber, because RoomPolicy tracks every one and releases them together.
 */

/**
 * The stage-level bus. It OUTLIVES any single room, which is why every frame
 * subscription is tracked; injectable so tests can count listeners.
 */
export type RoomFrameEmitter = {
    on(name: 'frame', cb: () => void): () => void;
};

/** The only DOM the policy layer touches — see the leak contract's short list. */
export type RoomPolicyCanvas = { style: { cursor: string } };

export type RoomPolicyContext = {
    readonly stage: RoomStage;
    /** room-bus subscribe; dies with the room, tracked anyway */
    on<K extends RoomEventName>(
        name: K,
        cb: (payload: RoomEventPayloads[K]) => void,
    ): void;
    /** stage-bus frame subscribe; the stage OUTLIVES the room, so this is tracked */
    onFrame(cb: () => void): void;
    /** the canvas cursor, restored to what it was when the policy is disposed */
    setCursor(cursor: string): void;
    /** anything else that must be released */
    readonly disposer: Disposer;
};

export type RoomPolicyModule = (ctx: RoomPolicyContext) => void;

export type RoomPolicyDeps = {
    frames?: RoomFrameEmitter;
    canvas?: RoomPolicyCanvas;
};

export class RoomPolicy {
    private readonly disposer = new Disposer();
    /*
     * Resolved per use, never captured: GpuService.restart() swaps the renderer AND
     * its canvas after a device loss, so a stored element would be a detached node
     * ("never cache a singleton getter's return across a frame"). Tests inject a
     * canvas of their own instead.
     */
    private readonly resolveCanvas: () => RoomPolicyCanvas | undefined;
    /** whatever the page had before this visit; the canvas is not ours to keep */
    private readonly cursorBefore: string;

    constructor(
        stage: RoomStage,
        modules: readonly RoomPolicyModule[],
        deps: RoomPolicyDeps = {},
    ) {
        const injected = deps.canvas;

        this.resolveCanvas = injected ? () => injected : () => GetRenderer()?.canvas;
        this.cursorBefore = this.resolveCanvas()?.style.cursor ?? '';

        const frames = deps.frames ?? GetNitroStage().events;
        const ctx: RoomPolicyContext = {
            stage,
            on: (name, cb) => {
                this.disposer.add(stage.events.on(name, cb));
            },
            onFrame: cb => {
                this.disposer.add(frames.on('frame', cb));
            },
            setCursor: cursor => {
                const canvas = this.resolveCanvas();

                if (canvas) canvas.style.cursor = cursor;
            },
            disposer: this.disposer,
        };

        try {
            for (const module of modules) module(ctx);
        } catch (err) {
            // a policy that fails to build is never handed to RoomState, so nothing can
            // dispose it later; the modules that did register — frame subscriptions on
            // the stage bus among them — come off here or they outlive the room
            this.release();

            throw err;
        }
    }

    dispose(): void {
        this.release();
    }

    private release(): void {
        this.disposer.disposeAll();

        const canvas = this.resolveCanvas();

        if (canvas) canvas.style.cursor = this.cursorBefore;
    }
}
