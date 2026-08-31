import type { Renderer } from 'pixi.js';

import { IS_DEV } from '../../utils/IsDev';

/*
 * Monotonic count of BATCHER DRAW CALLS — "batches per frame" once differenced
 * against `GpuStats.frames`. It is the instrument design §6's perf-regression row
 * verifies through ("overlay batches/frame + frame time vs the step-5 baseline")
 * and the one step-8 acceptance signal (e) names as the ONLY place the 16-sampler
 * cliff is observable: a page count drifting from 4 toward 10 costs exactly what
 * the atlas was built to save while every other counter reads flat.
 *
 * THE NUMBER IS EXACT, NOT AN ESTIMATE, and the source is the installed pixi:
 * `executeInstructions` dispatches one `renderPipes[instruction.renderPipeId]
 * .execute(instruction)` per instruction (scene/container/utils/
 * executeInstructions.mjs), and the batch pipe's `execute` issues exactly one draw
 * on BOTH backends — `encoder.renderPassEncoder.drawIndexed(...)` in
 * `GpuBatchAdaptor.execute` (rendering/batcher/gpu/GpuBatchAdaptor.mjs) and
 * `renderer.geometry.draw(...)` in `GlBatchAdaptor.execute` (rendering/batcher/gl/
 * GlBatchAdaptor.mjs). So one tapped call IS one batch submitted. Counting
 * `Batcher.batchIndex` instead would count batches BUILT — pixi rebuilds an
 * instruction set only when its render group is dirty, so that number answers a
 * different question and drifts from the executed one every frame the scene is
 * static.
 *
 * It counts the batcher's draws and says so: graphics/mesh/filter pipes issue
 * draws of their own that this never sees. That is the right scope — the sampler
 * cliff is a BATCH-BREAK phenomenon (`Batcher.break` starts a new batch once a
 * batch's texture set reaches `maxBatchableTextures`), so the batcher is where a
 * page count above the limit turns into extra draws.
 *
 * Dev only, like `assertNoSelfSample` and the bind-group warn hook: a tap on the
 * hottest call in the renderer must not exist in a production build, and the
 * overlay that reads it is itself `import.meta.env.DEV`-gated. Production reads 0.
 *
 * The tap is idempotent per renderer object (`TAP_FLAG`), so `GpuService`'s two
 * adoption sites — boot and every restart — can both call `attach` without
 * stacking wrappers. Not a cache: one ever-growing integer with no entries to
 * bound, so leak rule 4 is satisfied by shape.
 */
let draws = 0;

// pixi's BatcherPipe.execute; `batch` is its own instruction type and this tap
// neither reads nor forwards anything but the argument it was handed
type BatchPipe = { execute: (batch: never) => void };

const TAP_FLAG = '__nitroBatchDrawTapped';

export const BatchDrawTally = {
    /**
     * Wrap this renderer's batch pipe so every batch it draws is counted. Safe to
     * call on a renderer that has no batch pipe (a stub in a test, a backend
     * without one): it simply does not tap.
     */
    attach(renderer: Renderer): void {
        if (!IS_DEV) return;

        const pipe = (renderer as unknown as { renderPipes?: { batch?: BatchPipe } })
            .renderPipes?.batch;

        if (!pipe) return;

        const tapped = pipe as BatchPipe & { [TAP_FLAG]?: boolean };

        if (tapped[TAP_FLAG]) return;

        const original = pipe.execute.bind(pipe);

        tapped[TAP_FLAG] = true;
        pipe.execute = batch => {
            draws++;

            original(batch);
        };
    },
    count(): number {
        return draws;
    },
};
