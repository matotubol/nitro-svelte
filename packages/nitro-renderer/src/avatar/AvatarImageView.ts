import {
    AvatarGeometryType,
    AvatarScaleType,
    AvatarSetType,
    type ExtractedImage,
    type IAvatarImage,
} from '@nitrodevco/nitro-api';
import type { Texture } from 'pixi.js';
import { Container, Rectangle, Sprite } from 'pixi.js';

import type { AvatarTextureHandle } from './host/AvatarRasterHost';
import { GetAvatarRasterHost } from './host/GetAvatarRasterHost';

export type AvatarImageViewType = 'face' | 'imager';

export interface AvatarImageViewOptions {
    type: AvatarImageViewType;
    setType?: AvatarSetType;
    scale?: number;
}

/** Renders fixed Habbo viewports without changing avatar asset registration. */
export class AvatarImageView {
    private static readonly FACE_SIZE = 50;
    private static readonly FACE_OFFSETS: Partial<
        Record<number, { x: number; y: number }>
    > = {
        2: { x: 21, y: 28 },
        3: { x: 21, y: 30 },
    };

    public static async render(
        avatar: IAvatarImage,
        options: AvatarImageViewOptions,
    ): Promise<ExtractedImage | undefined> {
        const handle = this.createTexture(avatar, options);

        if (!handle) return undefined;

        try {
            return await GetAvatarRasterHost().extract(handle.texture);
        } finally {
            handle.release();
        }
    }

    private static createTexture(
        avatar: IAvatarImage,
        options: AvatarImageViewOptions,
    ): AvatarTextureHandle | undefined {
        const host = GetAvatarRasterHost();
        const setType = options.setType ?? AvatarSetType.Full;
        const source = avatar.getImage(setType, false, 1);

        if (!source) return undefined;

        const frame =
            options.type === 'face'
                ? this.getFaceFrame(avatar)
                : this.getImagerFrame(avatar, setType);

        if (!frame) return undefined;

        const scale =
            Number.isFinite(options.scale) && (options.scale ?? 0) > 0
                ? options.scale!
                : 1;
        // Container FIRST, lease SECOND (leak rule 1): createAvatarContainer walks
        // getSprites/getLayerData/getAsset and can throw, and a lease minted before it
        // would be stranded with no release path.
        const container =
            options.type === 'imager' && setType === AvatarSetType.Full
                ? this.createAvatarContainer(avatar, source)
                : new Container({ children: [new Sprite(source)] });

        container.position.set(-frame.x * scale, -frame.y * scale);
        container.scale.set(scale);

        // leaseScratch, never leaseFrame: `source` above IS the composed avatar frame,
        // i.e. possibly an atlas slot, and it is sprited into `container` (directly, or
        // as the body sprite inside createAvatarContainer). Rendering that tree into
        // another slot of the same class would make the compose sample its own page.
        // Only fixed-frame arithmetic keeps the target off a canonical class today, and
        // `scale` is caller-supplied from a URL query — an accident, not a guarantee.
        const target = host.leaseScratch(
            Math.round(frame.width * scale),
            Math.round(frame.height * scale),
        );

        try {
            host.render(container, target.texture);
        } catch (error) {
            target.release();

            throw error;
        } finally {
            host.reclaimTree(container);
        }

        return target;
    }

    private static getFaceFrame(avatar: IAvatarImage): Rectangle | undefined {
        if (avatar.getScale() !== AvatarScaleType.Large) return undefined;

        const offset = this.FACE_OFFSETS[avatar.getDirection()];

        if (!offset) return undefined;

        return new Rectangle(offset.x, offset.y, this.FACE_SIZE, this.FACE_SIZE);
    }

    private static getImagerFrame(
        avatar: IAvatarImage,
        setType: AvatarSetType,
    ): Rectangle {
        if (setType === AvatarSetType.Head) {
            return avatar.getScale() === AvatarScaleType.Small
                ? new Rectangle(9, 18, 27, 30)
                : new Rectangle(19, 22, 54, 62);
        }

        const isSmall = avatar.getScale() === AvatarScaleType.Small;
        const isHorizontal =
            avatar.mainAction.definition?.geometryType ===
            AvatarGeometryType.Horizontal;
        const width = isHorizontal ? (isSmall ? 56 : 110) : isSmall ? 33 : 64;
        const height = isHorizontal ? (isSmall ? 33 : 64) : isSmall ? 56 : 110;

        if (isHorizontal)
            return new Rectangle(isSmall ? 10 : 17, isSmall ? 6 : 12, width, height);

        return new Rectangle(isSmall ? 7 : 13, isSmall ? 12 : 14, width, height);
    }

    private static createAvatarContainer(
        avatar: IAvatarImage,
        source: Texture,
    ): Container {
        const behind = new Container();
        const front = new Container();
        const body = new Sprite(source);
        const container = new Container({ children: [behind, body, front] });
        const direction = avatar.getDirection();
        const isSmall = avatar.getScale() === AvatarScaleType.Small;
        const avatarSize = isSmall ? 32 : 64;
        const canvasBottom = source.height - (isSmall ? 8 : 16);
        const canvasRegX = (source.width - avatarSize) / 2;

        for (const spriteData of avatar.getSprites()) {
            const layerData = avatar.getLayerData(spriteData);
            let offsetX = spriteData.getDirectionOffsetX(direction);
            let offsetY = spriteData.getDirectionOffsetY(direction);

            if (layerData) {
                offsetX += layerData.dx;
                offsetY += layerData.dy;
            }

            if (isSmall) {
                offsetX /= 2;
                offsetY /= 2;
            }

            if (spriteData.id === 'avatar') {
                body.position.set(offsetX, offsetY);

                continue;
            }

            let frame = 0;
            let assetDirection = spriteData.hasDirections ? direction : 0;

            if (layerData) {
                frame = layerData.animationFrame;
                assetDirection += layerData.dd;
            }

            assetDirection = ((assetDirection % 8) + 8) % 8;

            const asset = avatar.getAsset(
                `${avatar.getScale()}_${spriteData.member}_${assetDirection}_${frame}`,
            );

            if (!asset?.texture) continue;

            const sprite = new Sprite(asset.texture);

            sprite.position.set(
                asset.offsetX + canvasRegX + offsetX,
                asset.offsetY + canvasBottom + offsetY,
            );

            if (asset.flipH) {
                sprite.scale.x = -1;
                sprite.x += asset.width;
            }

            if (asset.flipV) {
                sprite.scale.y = -1;
                sprite.y += asset.height;
            }

            if (spriteData.ink === 33) sprite.blendMode = 'add';

            (spriteData.getDirectionOffsetZ(direction) < 0 ? behind : front).addChild(
                sprite,
            );
        }

        return container;
    }
}
