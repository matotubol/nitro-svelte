import type { Texture } from 'pixi.js';

// vite injects import.meta.env; plain node lacks it, so invariants default to loud (dev)
const IS_DEV = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV ?? true;

export type LeaseBackend = {
    readonly generation: number;
    handleFinalRelease(lease: TextureLease): void;
};

// Refcounted handle for a GPU texture; release at 0 hands the texture to its backend's
// reclaim path. Generation-tagged: a bumped backend generation (device loss) kills alive.
export class TextureLease {
    private _texture: Texture;
    private _backend: LeaseBackend;
    private _generation: number;
    private _refs = 1;

    constructor(texture: Texture, backend: LeaseBackend, generation: number) {
        this._texture = texture;
        this._backend = backend;
        this._generation = generation;
    }

    public get texture(): Texture {
        return this._texture;
    }

    public get generation(): number {
        return this._generation;
    }

    public get alive(): boolean {
        return (this._refs > 0) && !this._texture.destroyed && (this._generation === this._backend.generation);
    }

    public retain(): TextureLease {
        if (this._refs <= 0) {
            if (IS_DEV) throw new Error('TextureLease: retain after final release');

            console.warn('TextureLease: retain after final release');

            return this;
        }

        this._refs++;

        return this;
    }

    public release(): void {
        if (this._refs <= 0) {
            if (IS_DEV) throw new Error('TextureLease: double release');

            console.warn('TextureLease: double release');

            return;
        }

        this._refs--;

        if (this._refs === 0) this._backend.handleFinalRelease(this);
    }
}
