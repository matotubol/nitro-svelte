import { NitroLogger } from '@nitrodevco/nitro-api';
import {
    BindGroup,
    BindGroupSystem,
    getTextureBatchBindGroup,
    RenderTexture,
} from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TextureDeathAudit } from '../../utils/TextureDeathAudit';
import { TextureUtils } from '../../utils/TextureUtils';
import { BatchGroupCacheControl } from '../gpu/BatchGroupCacheControl';

// Pins the H2 fix TextureUtils.destroyTexture/destroySource encode: a sanctioned
// texture death EVICTS the dying source's cached batch BindGroups first
// (BatchGroupCacheControl.evictBySource — the groups are genuinely destroyed), so
// the death is warn-free WITHOUT stripping any 'change' listeners. Pixi's only
// self-repair channel ('change' -> group re-key -> cache miss -> loud fail-fast)
// stays intact: a source held by a foreign BindGroup still warns on destroy, and
// getBindGroup over a destroyed resource still throws. Every death lands in the
// TextureDeathAudit ring, and the dev displayed-probe names a still-displaying
// owner before the destroy runs.
describe('TextureUtils texture death (evict-before-destroy)', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        TextureDeathAudit.setDisplayedProbe(undefined);
        NitroLogger.LOG_ERROR = false;
    });

    it('destroys a cache-held texture warn-free: its batch groups die first', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const source = texture.source;
        const group = getTextureBatchBindGroup([source], 1, 1);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const onDestroy = vi.fn();

        source.once('destroy', onDestroy);

        TextureUtils.destroyTexture(texture);

        expect(texture.destroyed).toBe(true);
        expect(source.destroyed).toBe(true);
        expect(onDestroy).toHaveBeenCalledTimes(1);
        expect(warn).not.toHaveBeenCalled();
        // evicted means genuinely destroyed, not silenced: resources are nulled
        expect((group as unknown as { resources: unknown }).resources).toBeNull();
    });

    it('destroys a cache-held bare source (asset atlas eviction) warn-free', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const source = texture.source;

        getTextureBatchBindGroup([source], 1, 1);

        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        TextureUtils.destroySource(source);

        expect(source.destroyed).toBe(true);
        expect(warn).not.toHaveBeenCalled();
    });

    it('channel intact: a source held by a FOREIGN BindGroup still warns', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const source = texture.source;
        const foreign = new BindGroup({ 0: source, 1: source.style });
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        // the foreign group is NOT in the batcher cache, so eviction cannot reach
        // it — its 'change' listener must survive the sanctioned death and fire
        // the stock warn: the loud true positive H2 restores, never muted
        TextureUtils.destroyTexture(texture);

        expect(warn).toHaveBeenCalled();
        // and the stock repair ran: the group nulled its slot for the dead member
        expect(foreign.getResource(0)).toBeNull();
    });

    it('fail-fast: getBindGroup over a destroyed resource throws', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const source = texture.source;
        const foreign = new BindGroup({ 0: source });

        vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        TextureUtils.destroyTexture(texture);

        const system = new BindGroupSystem(
            {} as unknown as ConstructorParameters<typeof BindGroupSystem>[0],
        );

        (system as unknown as { contextChange: (gpu: unknown) => void }).contextChange({
            device: {},
        });

        const program = {
            _layoutKey: 0,
            layout: [{ 0: 0 }],
        } as unknown as Parameters<BindGroupSystem['getBindGroup']>[1];

        expect(() => system.getBindGroup(foreign, program, 0)).toThrow(
            /destroyed while a shader still uses it/,
        );
    });

    it('evicts the source from the batch cache BEFORE the stock destroy runs', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const source = texture.source;
        const aliveAtEvict: boolean[] = [];
        const evict = vi
            .spyOn(BatchGroupCacheControl, 'evictBySource')
            .mockImplementation(() => {
                aliveAtEvict.push(source.destroyed);
            });

        TextureUtils.destroyTexture(texture);

        expect(evict).toHaveBeenCalledWith(source);
        expect(aliveAtEvict).toEqual([false]);
        expect(texture.destroyed).toBe(true);
    });

    it('records every sanctioned death in the audit ring', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const uid = texture.source.uid;

        TextureUtils.destroyTexture(texture);

        expect(TextureDeathAudit.dump()).toContain(`uid=${uid}`);
    });

    it('dev displayed-probe: names the owner of a texture dying on screen', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });
        const probe = vi.fn(() => 'room 1: user#5 sprite avatar');
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        NitroLogger.LOG_ERROR = true;
        TextureDeathAudit.setDisplayedProbe(probe);

        TextureUtils.destroyTexture(texture);

        expect(probe).toHaveBeenCalledWith(texture);
        expect(error).toHaveBeenCalledWith(
            '[Nitro]',
            expect.stringContaining('room 1: user#5 sprite avatar'),
        );
    });

    it('tolerates undefined, null and already-destroyed textures', () => {
        const texture = RenderTexture.create({ width: 8, height: 8 });

        TextureUtils.destroyTexture(texture);

        expect(() => {
            TextureUtils.destroyTexture(texture);
            TextureUtils.destroyTexture(undefined);
            TextureUtils.destroyTexture(null);
            TextureUtils.destroySource(undefined);
            TextureUtils.destroySource(null);
        }).not.toThrow();
    });
});
