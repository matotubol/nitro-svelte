import type { Container } from 'pixi.js';
import { Point } from 'pixi.js';

import type { AvatarRasterHost, AvatarTextureHandle } from './host/AvatarRasterHost';

// One cached body-part render: a detached sprite tree plus, for resampled parts, the
// host lease backing it. Disposal defers through the host — never a mid-frame destroy.
export class AvatarImageBodyPartContainer {
    private _host: AvatarRasterHost;
    private _image: Container;
    private _regPoint: Point;
    private _offset: Point = new Point(0, 0);
    private _isCacheable: boolean;
    private _ownedTexture: AvatarTextureHandle | undefined;
    private _disposed = false;

    constructor(host: AvatarRasterHost, image: Container, regPoint: Point, isCacheable: boolean, ownedTexture: AvatarTextureHandle | undefined = undefined) {
        this._host = host;
        this._image = image;
        this._regPoint = regPoint;
        this._isCacheable = isCacheable;
        this._ownedTexture = ownedTexture;
    }

    public dispose(): void {
        if (this._disposed) return;

        this._disposed = true;
        this._host.reclaimTree(this._image);
        this._ownedTexture?.release();
        this._ownedTexture = undefined;
    }

    public get image(): Container {
        return this._image;
    }

    public get regPoint(): Point {
        return new Point(this._regPoint.x + this._offset.x, this._regPoint.y + this._offset.y);
    }

    public set offset(k: Point) {
        this._offset = k;
    }

    public get isCacheable(): boolean {
        return this._isCacheable;
    }
}
