import type { RoomGeometryScaleType } from '@nitrodevco/nitro-api';
import { Texture } from 'pixi.js';

import { TextureUtils } from '../../../../utils';
import { IsometricImageFurniVisualization } from './IsometricImageFurniVisualization';

export class FurnitureDynamicThumbnailVisualization extends IsometricImageFurniVisualization {
    private _cachedUrl: string | undefined = undefined;
    private _thumbnailTexture: Texture | undefined = undefined;
    private _pendingImage: HTMLImageElement | undefined = undefined;

    constructor() {
        super();

        this._hasOutline = true;
    }

    public override dispose(): void {
        super.dispose();

        this.clearPendingImage();
        this.replaceThumbnail(undefined);
    }

    // a hung URL otherwise pins this visualization (and its object graph) through the
    // browser's pending load until the request settles
    private clearPendingImage(): void {
        const image = this._pendingImage;

        if (!image) return;

        image.onload = null;
        image.src = '';

        this._pendingImage = undefined;
    }

    protected override updateModel(scale: RoomGeometryScaleType): boolean {
        const thumbnailUrl = this.getThumbnailURL();

        if (this._cachedUrl !== thumbnailUrl) {
            this._cachedUrl = thumbnailUrl;

            this.clearPendingImage();

            if (thumbnailUrl && thumbnailUrl.length > 0) {
                const image = new Image();

                this._pendingImage = image;

                image.src = thumbnailUrl;
                image.crossOrigin = '*';

                image.onload = () => {
                    if (this._pendingImage === image) this._pendingImage = undefined;

                    // stale load: disposed or the URL changed while the image was in flight
                    if (!this.object || this._cachedUrl !== thumbnailUrl) return;

                    // skipCache: this visualization owns the texture
                    const texture = Texture.from(image, true);

                    texture.source.scaleMode = 'linear';

                    this.replaceThumbnail(texture);
                };
            } else {
                this.replaceThumbnail(undefined);
            }
        }

        return super.updateModel(scale);
    }

    private replaceThumbnail(texture: Texture | undefined): void {
        TextureUtils.destroyTexture(this._thumbnailTexture);

        this._thumbnailTexture = texture;

        this.setThumbnailImages(texture);
    }

    protected getThumbnailURL(): string | undefined {
        throw new Error('This method must be overridden!');
    }
}
