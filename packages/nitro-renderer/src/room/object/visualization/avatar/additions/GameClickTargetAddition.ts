import {
    AlphaTolerance,
    type IRoomObjectSprite,
    RoomGeometryScaleType,
} from '@nitrodevco/nitro-api';
import type { RenderTexture } from 'pixi.js';

import { TextureUtils } from '../../../../../utils';
import type { IAvatarAddition } from './IAvatarAddition';

export class GameClickTargetAddition implements IAvatarAddition {
    private static WIDTH: number = 46;
    private static HEIGHT: number = 60;
    private static OFFSET_X: number = -23;
    private static OFFSET_Y: number = -48;

    private _asset: RenderTexture | undefined = undefined;

    constructor(private _id: number) {}

    public dispose(): void {
        if (this._asset) {
            TextureUtils.destroyTexture(this._asset);

            this._asset = undefined;
        }
    }

    public update(sprite: IRoomObjectSprite, _scale: RoomGeometryScaleType): void {
        if (!sprite) return;

        if (!this._asset)
            this._asset = TextureUtils.createRenderTexture(
                GameClickTargetAddition.WIDTH,
                GameClickTargetAddition.HEIGHT,
            );

        if (this._asset) {
            sprite.visible = true;
            sprite.texture = this._asset;
            sprite.offsetX = GameClickTargetAddition.OFFSET_X;
            sprite.offsetY = GameClickTargetAddition.OFFSET_Y;
            sprite.alphaTolerance = AlphaTolerance.MATCH_ALL_PIXELS;
        }
    }

    public animate(_sprite: IRoomObjectSprite): boolean {
        return false;
    }

    public get id(): number {
        return this._id;
    }
}
