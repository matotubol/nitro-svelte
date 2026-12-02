import type {
    AvatarBodyPartType,
    AvatarSetType,
    IActiveActionData,
    IAvatarCanvas,
    IAvatarImage,
} from '@nitrodevco/nitro-api';
import {
    AvatarDirectionAngle,
    AvatarFigurePartType,
    AvatarGeometryType,
    AvatarScaleType,
} from '@nitrodevco/nitro-api';
import type { TextureSource } from 'pixi.js';
import { Container, Matrix, Point, Rectangle, Sprite, Texture } from 'pixi.js';

import type { AssetAliasCollection } from '../alias';
import { AvatarAnimationLayerData } from '../animation';
import { AvatarImageBodyPartContainer } from '../AvatarImageBodyPartContainer';
import type { AvatarImagePartContainer } from '../AvatarImagePartContainer';
import type { AvatarStructure } from '../AvatarStructure';
import type { AvatarRasterHost, AvatarTextureHandle } from '../host/AvatarRasterHost';
import { AvatarImageActionCache } from './AvatarImageActionCache';
import { AvatarImageBodyPartCache } from './AvatarImageBodyPartCache';
import { AvatarImageDirectionCache } from './AvatarImageDirectionCache';
import { ImageData } from './ImageData';

// Per-avatar body-part render cache: bodyPart -> action -> direction -> frame image.
// Evictions dispose through the host's deferred reclaim, never synchronously mid-frame.
export class AvatarImageCache {
    // idle actions older than this are dropped by the periodic cleanup sweep
    private static INACTIVE_ACTION_BUDGET_MS: number = 60000;

    private _structure: AvatarStructure;
    private _avatar: IAvatarImage;
    private _assets: AssetAliasCollection;
    private _host: AvatarRasterHost;
    private _scale: AvatarScaleType;
    private _geometryType: AvatarGeometryType | undefined;
    private _cache: Map<AvatarBodyPartType, AvatarImageBodyPartCache> = new Map();
    private _canvas: IAvatarCanvas | undefined = undefined;
    private _defaultAction: string = 'std';
    private _matrix: Matrix = new Matrix();
    private _disposed: boolean = false;
    private _largeScaledSmall: boolean;

    constructor(
        structure: AvatarStructure,
        avatar: IAvatarImage,
        assets: AssetAliasCollection,
        scale: AvatarScaleType,
        largeScaledSmall: boolean,
        host: AvatarRasterHost,
    ) {
        this._structure = structure;
        this._avatar = avatar;
        this._assets = assets;
        this._scale = scale;
        this._largeScaledSmall = largeScaledSmall;
        this._host = host;
    }

    public dispose(): void {
        if (this._disposed) return;

        this._disposed = true;
        this._canvas = undefined;

        for (const cache of this._cache.values()) cache.dispose();

        this._cache.clear();
    }

    public disposeInactiveActions(
        k: number = AvatarImageCache.INACTIVE_ACTION_BUDGET_MS,
    ): void {
        const time = this._host.now();

        for (const cache of this._cache.values()) cache.disposeActions(k, time);
    }

    public resetBodyPartCache(action: IActiveActionData): void {
        for (const cache of this._cache.values()) cache.setAction(action, 0);
    }

    public setDirection(setType: AvatarSetType, direction: number): void {
        const parts = this._structure.getBodyPartsUnordered(setType);

        if (!parts) return;

        for (const part of parts) this.getBodyPartCache(part).direction = direction;
    }

    public setAction(action: IActiveActionData, time: number): void {
        for (const part of this._structure.getActiveBodyPartIds(action, this._avatar))
            this.getBodyPartCache(part).setAction(action, time);
    }

    public setGeometryType(type: AvatarGeometryType): void {
        if (this._geometryType === type) return;

        // sit<->stand keeps the cache warm: their renders share assets, only the canvas moves
        if (
            (this._geometryType === AvatarGeometryType.Sitting &&
                type === AvatarGeometryType.Vertical) ||
            (this._geometryType === AvatarGeometryType.Vertical &&
                type === AvatarGeometryType.Sitting) ||
            (this._geometryType === AvatarGeometryType.SnowwarsHorizontal &&
                type === AvatarGeometryType.SnowwarsHorizontal)
        ) {
            this._geometryType = type;
            this._canvas = undefined;

            return;
        }

        this.disposeInactiveActions(0);

        this._geometryType = type;
        this._canvas = undefined;
    }

    public getImageContainer(
        setType: AvatarBodyPartType,
        frameNumber: number,
    ): AvatarImageBodyPartContainer | undefined {
        const cache = this.getBodyPartCache(setType);
        let direction = cache.direction;
        let action = cache.action;
        let frame = frameNumber;

        if (!action?.definition) return undefined;

        if (action.definition.startFromFrameZero) frame -= action.startFrame;

        let activeAction = action;
        let removes: string[] = [];
        let layerItems: Map<AvatarFigurePartType, number | string> = new Map();
        const point = new Point();

        if (action.definition.isAnimation) {
            const animation = this._structure.getAnimation(
                `${action.definition.state}.${action.actionParameter}`,
            );

            if (animation) {
                const layer = animation.getLayerData(
                    frameNumber - action.startFrame,
                    setType,
                    action.overridingAction,
                );

                if (layer) {
                    let dirOffset = direction + layer.dd;

                    if (layer.dd < 0) {
                        if (dirOffset < 0) dirOffset = 8 + dirOffset;
                        else if (dirOffset > 7) dirOffset = 8 - dirOffset;
                    } else if (dirOffset < 0) dirOffset = dirOffset + 8;
                    else if (dirOffset > 7) dirOffset = dirOffset - 8;

                    if (this._scale === AvatarScaleType.Large) {
                        point.x = layer.dx;
                        point.y = layer.dy;
                    } else {
                        point.x = layer.dx / 2;
                        point.y = layer.dy / 2;
                    }

                    frame = layer.animationFrame;

                    if (layer.action) action = layer.action;

                    if (layer.type === AvatarAnimationLayerData.BODYPART) {
                        if (layer.action != null) activeAction = layer.action;

                        direction = dirOffset;
                    } else if (layer.type === AvatarAnimationLayerData.FX)
                        direction = dirOffset;

                    layerItems = layer.items;
                }

                removes = animation.removeData;
            }
        }

        let actionCache = cache.getActionCache(activeAction);

        if (!actionCache) {
            actionCache = new AvatarImageActionCache(this._host.now());

            cache.updateActionCache(activeAction, actionCache);
        }

        let dirCache = actionCache.getDirectionCache(direction);

        if (!dirCache) {
            dirCache = new AvatarImageDirectionCache(
                this._structure.getParts(
                    setType,
                    this._avatar.getFigure(),
                    activeAction,
                    this._geometryType!,
                    direction,
                    removes,
                    this._avatar,
                    layerItems,
                ),
            );

            actionCache.updateDirectionCache(direction, dirCache);
        }

        let bodyPartContainer = dirCache.getImageContainer(frame);

        if (!bodyPartContainer) {
            bodyPartContainer = this.renderBodyPart(
                direction,
                dirCache.getPartList(),
                frame,
                action,
            );

            if (!bodyPartContainer) return undefined;

            if (bodyPartContainer.isCacheable)
                dirCache.updateImageContainer(bodyPartContainer, frame);
        }

        const offset = this._structure.getFrameBodyPartOffset(
            activeAction,
            direction,
            frame,
            setType,
        );

        point.x += offset.x;
        point.y += offset.y;

        bodyPartContainer.offset = point;

        return bodyPartContainer;
    }

    /**
     * Drops cached renders for the given body parts, keeping every other part warm.
     * Passing nothing clears the whole cache, which is the old behaviour.
     */
    public invalidateBodyParts(bodyParts?: AvatarBodyPartType[]): void {
        if (this._disposed) return;

        if (!bodyParts) {
            for (const cache of this._cache.values()) cache.dispose();

            this._cache.clear();

            return;
        }

        for (const bodyPart of bodyParts) {
            const cache = this._cache.get(bodyPart);

            if (!cache) continue;

            cache.dispose();

            this._cache.delete(bodyPart);
        }
    }

    public getBodyPartCache(k: AvatarBodyPartType): AvatarImageBodyPartCache {
        let existing = this._cache.get(k);

        if (!existing) {
            existing = new AvatarImageBodyPartCache();

            this._cache.set(k, existing);
        }

        return existing;
    }

    private renderBodyPart(
        direction: number,
        containers: AvatarImagePartContainer[],
        frameCount: number,
        action: IActiveActionData,
    ): AvatarImageBodyPartContainer | undefined {
        if (!containers || !action?.definition) return undefined;

        if (!this._canvas)
            this._canvas = this._structure.getCanvas(this._scale, this._geometryType!);

        if (!this._canvas) return undefined;

        const isFlipped = AvatarDirectionAngle.DIRECTION_IS_FLIPPED[direction] ?? false;
        const unionImages: ImageData[] = [];

        let assetPartDefinition = action.definition.assetPartDefinition;
        let isCacheable = true;

        for (let i = containers.length - 1; i >= 0; i--) {
            const container = containers[i];

            let color = 16777215;

            if (
                (direction === 7 &&
                    (container.partType === AvatarFigurePartType.Face ||
                        container.partType === AvatarFigurePartType.Eyes)) ||
                (container.partType === AvatarFigurePartType.RightHandItem &&
                    container.partId === undefined)
            )
                continue;

            const partId = container.partId;
            const animationFrame = container.getFrameDefinition(frameCount);

            let partType = container.partType;
            let assetDirection = direction;

            let frameNumber = 0;
            let flipH = false;

            if (animationFrame) {
                frameNumber = animationFrame.number;

                if (
                    animationFrame.assetPartDefinition &&
                    animationFrame.assetPartDefinition !== ''
                )
                    assetPartDefinition = animationFrame.assetPartDefinition;
            } else frameNumber = container.getFrameIndex(frameCount);

            if (isFlipped) {
                if (
                    (assetPartDefinition === 'wav' &&
                        (partType === AvatarFigurePartType.LeftHand ||
                            partType === AvatarFigurePartType.LeftSleeve ||
                            partType === AvatarFigurePartType.LeftCoatSleeve ||
                            partType === AvatarFigurePartType.MiscLeft)) ||
                    (assetPartDefinition === 'drk' &&
                        (partType === AvatarFigurePartType.RightHand ||
                            partType === AvatarFigurePartType.RightSleeve ||
                            partType === AvatarFigurePartType.RightCoatSleeve ||
                            partType === AvatarFigurePartType.MiscRight)) ||
                    (assetPartDefinition === 'blw' &&
                        partType === AvatarFigurePartType.RightHand) ||
                    (assetPartDefinition === 'sig' &&
                        partType === AvatarFigurePartType.LeftHand) ||
                    (assetPartDefinition === 'respect' &&
                        partType === AvatarFigurePartType.LeftHand) ||
                    partType === AvatarFigurePartType.RightHandItem ||
                    partType === AvatarFigurePartType.LeftHandItem ||
                    partType === AvatarFigurePartType.ChestPrint
                ) {
                    flipH = true;
                } else {
                    if (direction === 4) assetDirection = 2;
                    else if (direction === 5) assetDirection = 1;
                    else if (direction === 6) assetDirection = 0;

                    if (
                        container.flippedPartType &&
                        container.flippedPartType !== partType
                    )
                        partType = container.flippedPartType;
                }
            }

            const assetScale = this._largeScaledSmall
                ? AvatarScaleType.Large
                : this._scale;
            let assetName = `${assetScale}_${assetPartDefinition}_${partType}_${partId}_${assetDirection}_${frameNumber}`;
            let asset = this._assets.getAsset(assetName);

            if (!asset) {
                assetName = `${assetScale}_${assetPartDefinition}_${partType}_${partId}_${assetDirection}_0`;
                asset = this._assets.getAsset(assetName);
            }

            if (!asset) {
                assetName = `${assetScale}_${this._defaultAction}_${partType}_${partId}_${assetDirection}_${frameNumber}`;
                asset = this._assets.getAsset(assetName);
            }

            if (!asset) {
                assetName = `${assetScale}_${this._defaultAction}_${partType}_${partId}_${assetDirection}_0`;
                asset = this._assets.getAsset(assetName);
            }

            // A miss here is permanent, not transient: AvatarRenderManager only builds a
            // real AvatarImage once every library for the figure has settled, so the
            // fallback chain above has already seen everything it will ever see. Keep the
            // body part cacheable — clearing the flag would re-render it every frame.
            if (!asset) continue;

            if (!asset.texture) {
                isCacheable = false;
            } else {
                if (container.isColorable && container.color)
                    color = container.color.rgb;

                const offset = new Point(-asset.x, -asset.y);

                if (flipH)
                    offset.x =
                        offset.x + (this._scale === AvatarScaleType.Large ? 65 : 31);

                unionImages.push(
                    new ImageData(asset.texture, asset.rectangle, offset, flipH, color),
                );
            }
        }

        if (!unionImages.length) return undefined;

        const imageData = this.createUnionImage(unionImages, isFlipped);
        const canvasOffset =
            this._scale === AvatarScaleType.Large
                ? this._canvas.height - 16
                : this._canvas.height - 8;
        const regPoint = imageData.regPoint.clone();

        if (this._largeScaledSmall) {
            regPoint.x /= 2;
            regPoint.y /= 2;
        }

        const offset = new Point(-regPoint.x, canvasOffset - regPoint.y);

        if (isFlipped && assetPartDefinition !== 'lay')
            offset.x = offset.x + (this._scale === AvatarScaleType.Large ? 67 : 31);

        if (!imageData.container) return undefined;

        let bodyPart = imageData.container;
        let ownedTexture: AvatarTextureHandle | undefined;

        if (this._largeScaledSmall) {
            ownedTexture = this.resampleBodyPart(
                bodyPart,
                imageData.rect.width,
                imageData.rect.height,
            );
            bodyPart = new Container({ children: [new Sprite(ownedTexture.texture)] });
        }

        return new AvatarImageBodyPartContainer(
            this._host,
            bodyPart,
            offset,
            isCacheable,
            ownedTexture,
        );
    }

    /** Matches Flash's smooth, rounded BitmapData resample used by the h_50 avatar scale. */
    private resampleBodyPart(
        container: Container,
        width: number,
        height: number,
    ): AvatarTextureHandle {
        const targetWidth = Math.max(1, Math.round(width * 0.5));
        const targetHeight = Math.max(1, Math.round(height * 0.5));
        // leaseScratch, never leaseFrame: this Texture is sprited straight back into
        // the compose tree (see the caller, `new Sprite(ownedTexture.texture)`) and
        // that tree is rendered into the avatar's own frame target. If both were atlas
        // slots of one class they would share a page, and the compose would bind its
        // own colour attachment as a sampled texture. It is also LONG-LIVED — retained
        // by AvatarImageBodyPartContainer for the cached part's lifetime — so a
        // coincidentally canonical size would hold an atlas cell indefinitely.
        const target = this._host.leaseScratch(targetWidth, targetHeight);

        const previousScaleModes = new Map<TextureSource, TextureSource['scaleMode']>();

        for (const child of container.children) {
            if (!(child instanceof Sprite) || child.texture === Texture.EMPTY) continue;

            const source = child.texture.source;

            if (!previousScaleModes.has(source))
                previousScaleModes.set(source, source.scaleMode);

            source.scaleMode = 'linear';
        }

        container.scale.set(targetWidth / width, targetHeight / height);

        try {
            this._host.render(container, target.texture);
        } catch (error) {
            target.release();

            throw error;
        } finally {
            for (const [source, scaleMode] of previousScaleModes)
                source.scaleMode = scaleMode;

            this._host.reclaimTree(container);
        }

        return target;
    }

    private createUnionImage(images: ImageData[], isFlipped: boolean): ImageData {
        let bounds: Rectangle | undefined;

        // Seed with the first rect: enlarging an empty (0,0,0,0) rectangle
        // would drag the origin into the union and pad every body part image.
        for (const image of images)
            bounds = bounds
                ? bounds.enlarge(image.offsetRect)
                : image.offsetRect.clone();

        if (!bounds) bounds = new Rectangle();

        const point = new Point(-bounds.x, -bounds.y);
        const container = new Container();
        const sprite = new Sprite(Texture.EMPTY);

        sprite.width = bounds.width;
        sprite.height = bounds.height;

        container.addChild(sprite);

        for (const data of images) {
            if (!data) continue;

            const texture = data.texture;
            const color = data.colorTransform;
            const flipH = !(isFlipped && data.flipH) && (isFlipped || data.flipH);
            const regPoint = point.clone();

            regPoint.x -= data.regPoint.x;
            regPoint.y -= data.regPoint.y;

            if (isFlipped)
                regPoint.x = container.width - (regPoint.x + data.rect.width);

            if (flipH) {
                this._matrix.a = -1;
                this._matrix.tx = data.rect.x + data.rect.width + regPoint.x;
                this._matrix.ty = regPoint.y - data.rect.y;
            } else {
                this._matrix.a = 1;
                this._matrix.tx = regPoint.x - data.rect.x;
                this._matrix.ty = regPoint.y - data.rect.y;
            }

            const partSprite = new Sprite(texture);

            partSprite.tint = color;
            partSprite.setFromMatrix(this._matrix);

            container.addChild(partSprite);
        }

        return new ImageData(
            undefined,
            container.getLocalBounds().rectangle,
            point,
            isFlipped,
            0,
            container,
        );
    }
}
