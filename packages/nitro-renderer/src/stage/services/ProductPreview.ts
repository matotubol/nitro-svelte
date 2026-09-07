import type { IObjectData } from '@nitrodevco/nitro-api';
import {
    FurnitureUsagePolicyEnum,
    LegacyDataType,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';

import { GetAvatarRenderManager } from '../../avatar/GetAvatarRenderManager';
import { GetRoomContentLoader } from '../../room/GetRoomContentLoader';
import type { PreviewRoomHandle } from './PreviewerService';

export type ProductPreviewContent = (
    | {
          kind: 'floor' | 'wall';
          classId: number;
          extraParam: string;
          objectData?: IObjectData;
          extra?: number;
      }
    | { kind: 'avatar'; figure: string; gender: string; effectId: number }
    | {
          kind: 'surface';
          floor?: string;
          wall?: string;
          landscape?: string;
          windowClassId?: number;
      }
) & {
    roomStyle?: {
        floor: string;
        wall: string;
        landscape: string;
        wallsVisible: boolean;
    };
    automaticStateChange?: boolean;
};
export type PreviewAvatarAction = 'std' | 'mv' | 'sit' | 'lay';

/** RoomPreviewer/ProductViewCatalogWidget policy. Coordinates stay inside the engine. */
export class ProductPreview {
    private category = RoomObjectCategoryEnum.Floor;
    private direction = 2;
    private action: PreviewAvatarAction = 'std';
    private content?: ProductPreviewContent;
    private releaseFrame: () => void;
    private lastStateChange = 0;
    private framed = false;
    private framedWidth = 0;
    private framedHeight = 0;
    private zoomed = false;
    private selectionVersion = 0;
    private disposed = false;

    /** Use the content loader's existing deduplicated downloads before touching the scene. */
    public async select(content: ProductPreviewContent): Promise<void> {
        const version = ++this.selectionVersion;
        if (content.kind === 'floor' || content.kind === 'wall') {
            const loader = GetRoomContentLoader();
            const type =
                content.kind === 'floor'
                    ? loader.getFurnitureFloorNameForTypeId(content.classId)
                    : loader.getFurnitureWallNameForTypeId(
                          content.classId,
                          content.extraParam,
                      );
            if (!(await loader.downloadAssetAsync(type))) return;
        } else if (content.kind === 'avatar') {
            const avatars = GetAvatarRenderManager();
            await Promise.all([
                avatars.downloadAvatarFigureAsync(
                    avatars.createFigureContainer(content.figure),
                ),
                content.effectId > 0
                    ? avatars.downloadAvatarEffectAsync(content.effectId)
                    : Promise.resolve(),
            ]);
        } else if (content.kind === 'surface' && content.windowClassId !== undefined) {
            const loader = GetRoomContentLoader();
            if (
                !(await loader.downloadAssetAsync(
                    loader.getFurnitureWallNameForTypeId(content.windowClassId, ''),
                ))
            )
                return;
        }
        if (this.disposed || version !== this.selectionVersion) return;
        this.show(content);
    }

    constructor(public readonly handle: PreviewRoomHandle) {
        handle.update.setPlaneVisibility(true, true);
        this.releaseFrame = handle.onBeforeRender(time => this.frame(time));
    }

    public show(content: ProductPreviewContent): void {
        const { update } = this.handle;
        const previous = this.content;
        // Surface browsing changes only the planes; retain the sample window and camera.
        if (
            previous?.kind === 'surface' &&
            content.kind === 'surface' &&
            previous.windowClassId === content.windowClassId
        ) {
            this.content = content;
            update.setPlaneTypes(
                content.floor ?? '101',
                content.wall ?? '101',
                content.landscape ?? '1.1',
            );
            this.handle.markDirty();
            return;
        }
        // Outfit/effect browsing retains the live avatar, animation and camera.
        if (previous?.kind === 'avatar' && content.kind === 'avatar') {
            this.content = content;
            if (
                previous.figure !== content.figure ||
                previous.gender !== content.gender
            )
                update.updateUserFigure(1, content.figure, content.gender);
            if (previous.effectId !== content.effectId)
                update.updateUserEffect(1, content.effectId);
            this.handle.markDirty();
            return;
        }
        update.removeFloorItem(1);
        update.removeWallItem(1);
        update.removeUser(1);
        this.content = content;
        this.framed = false;
        this.lastStateChange = 0;
        this.handle.setZoom(1);
        this.handle.setCanvasOffset(0, 0);
        if (previous?.kind === 'surface') update.setPlaneTypes('110', '99999', '1');
        if (content.roomStyle) {
            update.setPlaneTypes(
                content.roomStyle.floor,
                content.roomStyle.wall,
                content.roomStyle.landscape,
            );
            update.setPlaneVisibility(content.roomStyle.wallsVisible, true);
        }
        if (content.kind === 'avatar') {
            this.category = RoomObjectCategoryEnum.Unit;
            update.addUser(
                1,
                new Vector3d(2, 2, 0),
                new Vector3d(90),
                135,
                RoomObjectUserType.User,
                content.figure,
                content.gender,
            );
            update.updateUserEffect(1, content.effectId);
            this.setAction(this.action);
        } else if (content.kind === 'floor') {
            this.category = RoomObjectCategoryEnum.Floor;
            const data = new LegacyDataType();
            data.setString(content.extraParam);
            update.addFloorItem(
                1,
                content.classId,
                undefined,
                new Vector3d(2, 2, 0),
                new Vector3d(90),
                content.objectData?.state ?? 0,
                content.objectData ?? data,
                content.extra ?? 0,
                -1,
                FurnitureUsagePolicyEnum.Nobody,
                0,
                '',
                0,
            );
            if (content.extra !== undefined)
                this.handle.objects
                    .get(RoomObjectCategoryEnum.Floor, 1)
                    ?.setModelValue(
                        RoomObjectVariableEnum.FurnitureExtras,
                        String(content.extra),
                    );
        } else if (content.kind === 'wall') {
            this.category = RoomObjectCategoryEnum.Wall;
            this.handle.room.addFurnitureWallByVector(
                1,
                content.classId,
                new Vector3d(0.5, 2.3, 1.8),
                new Vector3d(90),
                0,
                content.extraParam,
            );
        } else if (content.kind === 'surface') {
            update.setPlaneVisibility(true, true);
            update.setPlaneTypes(
                content.floor ?? '101',
                content.wall ?? '101',
                content.landscape ?? '1.1',
            );
            if (content.windowClassId !== undefined)
                this.handle.room.addFurnitureWallByVector(
                    1,
                    content.windowClassId,
                    new Vector3d(2.5, 0.5, 2),
                    new Vector3d(180),
                    0,
                    '',
                );
        }
        this.handle.markDirty();
    }

    public rotate(forward: boolean): void {
        if (this.content?.kind === 'avatar') {
            const step = forward ? 1 : -1;
            this.direction =
                this.action === 'lay'
                    ? this.direction === 0
                        ? 2
                        : 0
                    : (this.direction + step + 8) % 8;
            if (this.action === 'sit' && this.direction % 2)
                this.direction = (this.direction + step + 8) % 8;
            this.setAction(this.action);
        } else {
            const object = this.handle.objects.get(this.category, 1);
            if (!object) return;
            const allowed =
                object.getModelValue<number[]>(
                    RoomObjectVariableEnum.FurnitureAllowedDirections,
                ) ?? [];
            const index = allowed.indexOf(object.direction.x);
            const direction =
                this.category === RoomObjectCategoryEnum.Wall
                    ? object.direction.x === 90
                        ? 180
                        : 90
                    : allowed[
                          (index + (forward ? 1 : -1) + allowed.length) % allowed.length
                      ];
            if (direction === undefined) return;
            object.setDirection(new Vector3d(direction));
            if (this.category === RoomObjectCategoryEnum.Wall)
                object.setLocation(
                    new Vector3d(
                        direction === 180 ? 2.3 : 0.5,
                        direction === 180 ? 0.5 : 2.3,
                        object.location.z,
                    ),
                );
        }
        this.framed = false;
        this.handle.markDirty();
    }

    public setZoomed(zoomed: boolean): void {
        this.zoomed = zoomed;
        this.framed = false;
        this.handle.markDirty();
    }

    public setAction(action: PreviewAvatarAction): void {
        this.action = action;
        if (this.content?.kind !== 'avatar') return;
        if (action === 'lay' && this.direction !== 0 && this.direction !== 2)
            this.direction = 2;
        if (action === 'sit' && this.direction % 2)
            this.direction = (this.direction + 1) % 8;
        const location =
            action === 'lay'
                ? new Vector3d(1, 1, 0.8)
                : new Vector3d(2, 2, action === 'sit' ? 0.55 : 0);
        this.handle.update.updateUser(
            1,
            location,
            undefined,
            false,
            0,
            new Vector3d(this.direction * 45),
            this.direction * 45,
        );
        this.handle.update.updateUserPosture(1, action);
        this.framed = false;
        this.handle.markDirty();
    }

    private frame(time: number): void {
        if (!this.content) return;
        if (this.content.kind === 'surface') {
            if (this.content.windowClassId === undefined || this.content.roomStyle)
                return;
            if (
                this.framed &&
                this.framedWidth === this.handle.width &&
                this.framedHeight === this.handle.height
            )
                return;
            const window = this.handle.objects.get(RoomObjectCategoryEnum.Wall, 1);
            if (!window?.isReady) return;
            const bounds = this.handle.getObjectBounds(1, RoomObjectCategoryEnum.Wall);
            if (!bounds || bounds.width < 1 || bounds.height < 1) return;
            // RoomPreviewCatalogWidget.setRoomImage: window left = center -45 +1,
            // bottom = center +20 +44. Move the camera once; the mask and frame agree.
            const offset = this.handle.getCanvasOffset();
            this.handle.setCanvasOffset(
                offset.x + this.handle.width / 2 - 44 - bounds.x,
                offset.y + this.handle.height / 2 + 64 - bounds.y - bounds.height,
            );
            this.framed = true;
            this.framedWidth = this.handle.width;
            this.framedHeight = this.handle.height;
            return;
        }
        if (this.content.kind === 'avatar') {
            // The feet stay anchored to the room. Hats, effects and walk frames must
            // never steer the camera or repeatedly measure/recenter the scene.
            this.handle.setZoom(this.zoomed ? 2 : 1);
            this.handle.setCanvasOffset(0, this.zoomed ? 80 : 40);
            return;
        }
        const object = this.handle.objects.get(this.category, 1);
        if (!object?.isReady) return;
        if (this.category !== RoomObjectCategoryEnum.Unit)
            object.setModelValue(RoomObjectVariableEnum.FurnitureInvisibleLayer, 1);
        if (
            this.content.kind === 'floor' &&
            this.content.automaticStateChange !== false
        ) {
            if (!this.lastStateChange) this.lastStateChange = time;
            else if (time - this.lastStateChange >= 2500) {
                this.handle.update.toggleFloorItemState(1);
                this.lastStateChange = time;
            }
        }
        if (
            this.framed &&
            this.framedWidth === this.handle.width &&
            this.framedHeight === this.handle.height
        )
            return;
        const bounds = this.handle.getObjectBounds(1, this.category);
        if (!bounds || bounds.width < 1 || bounds.height < 1) return;
        const zoom = this.handle.zoom;
        const desiredZoom =
            bounds.width / zoom > this.handle.width * 1.25 ||
            bounds.height / zoom > this.handle.height * 1.25
                ? 0.5
                : 1;
        if (zoom !== desiredZoom) {
            this.handle.setZoom(desiredZoom);
            return;
        }
        const offset = this.handle.getCanvasOffset();
        this.handle.setCanvasOffset(
            offset.x + this.handle.width / 2 - bounds.x - bounds.width / 2,
            offset.y + this.handle.height / 2 - bounds.y - bounds.height / 2 + 10,
        );
        this.framed = true;
        this.framedWidth = this.handle.width;
        this.framedHeight = this.handle.height;
    }

    public dispose(): void {
        this.disposed = true;
        this.selectionVersion++;
        this.releaseFrame();
        this.handle.dispose();
    }
}
