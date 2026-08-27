import type { Container, ImageLike, RenderTexture, Texture } from 'pixi.js';

import type { AvatarRasterHost, AvatarTextureHandle } from '../../avatar/host/AvatarRasterHost';
import { GetTickerTime } from '../../utils/GetTickerTime';
import type { GpuService } from '../gpu/GpuService';
import type { TextureLease } from '../gpu/TextureLease';

class LeaseHandle implements AvatarTextureHandle {
    private _lease: TextureLease;

    constructor(lease: TextureLease) {
        this._lease = lease;
    }

    public get texture(): RenderTexture {
        // arena's default factory creates RenderTextures
        return this._lease.texture as RenderTexture;
    }

    public get alive(): boolean {
        return this._lease.alive;
    }

    public retain(): AvatarTextureHandle {
        this._lease.retain();

        return this;
    }

    public release(): void {
        this._lease.release();
    }
}

// GpuService-backed host: composed avatar images live in arena leases whose final
// release funnels through the deferred reclaim queue — nothing the scene can still
// reference is ever repainted-by-reuse or destroyed mid-frame. Renders stay direct
// (not queued) because getImage consumers read the target synchronously.
export class StageAvatarRasterHost implements AvatarRasterHost {
    private _gpu: GpuService;

    constructor(gpu: GpuService) {
        this._gpu = gpu;
    }

    public lease(width: number, height: number): AvatarTextureHandle {
        return new LeaseHandle(this._gpu.lease(Math.max(1, width), Math.max(1, height)));
    }

    public render(container: Container, target: RenderTexture): void {
        // headless (no renderer): skip; leases stay blank, lifetimes still hold
        this._gpu.renderer?.render({ container, target, clear: true });
    }

    public reclaimTree(tree: Container): void {
        this._gpu.reclaimTree(tree);
    }

    public extractImage(source: Container | Texture): Promise<ImageLike> {
        return this.renderer.extract.image(source);
    }

    public extractBase64(source: Container | Texture): Promise<string> {
        return this.renderer.extract.base64(source);
    }

    public now(): number {
        return GetTickerTime();
    }

    private get renderer() {
        const renderer = this._gpu.renderer;

        if (!renderer) throw new Error('StageAvatarRasterHost: renderer unavailable');

        return renderer;
    }
}
