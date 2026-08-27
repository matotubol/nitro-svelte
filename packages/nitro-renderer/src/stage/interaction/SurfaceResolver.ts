import type { IVector3D } from '@nitrodevco/nitro-api';
import {
    RoomObjectUserTypeName,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';

import type { RoomObjectHandle } from '../room/RoomObjectHandle';
import { StackingHeightMap } from './StackingHeightMap';

// sprite-local pointer position; RoomObjectMouseEvent satisfies this structurally
export type SurfacePointer = {
    readonly localX: number;
    readonly localY: number;
    readonly spriteOffsetX: number;
    readonly spriteOffsetY: number;
};

// tile coordinates off a RoomObjectTileMouseEvent
export type TilePoint = {
    readonly tileX: number;
    readonly tileY: number;
};

// wall frame + position along it, off a RoomObjectWallMouseEvent
export type WallPoint = {
    readonly wallLocation: IVector3D;
    readonly wallWidth: IVector3D;
    readonly wallHeight: IVector3D;
    readonly x: number;
    readonly y: number;
    readonly direction: number;
};

// where the object stood when the drag began; tiles it already covers stay exempt
export type PlacementOrigin = {
    readonly location: IVector3D;
    readonly direction: IVector3D;
};

// legacy rounding: the tile the pointer is nearest, not the one it is inside. Not
// RoomObjectTileMouseEvent.tileXAsInt — that rounds at 0.499 and drags used 0.5.
export const snapToTile = (coordinate: number): number => Math.trunc(coordinate + 0.5);

// Furniture-surface resolution and placement validity — the CoordResolver of objects
// rather than planes. Where CoordResolver un-projects onto room planes, this one
// un-projects onto a furni's own stand/sit/lay surface and answers whether a
// footprint may occupy a set of tiles.
//
// Everything it needs is a handle, a model value, the camera scale or a sprite
// offset, so it never looks anything up: the sit/stand/lay flags are stamped onto
// the object model at creation and read straight back off the handle.
export class SurfaceResolver {
    private _getScale: () => number;
    private _heightMap = new StackingHeightMap();

    constructor(getScale: () => number) {
        this._getScale = getScale;
    }

    // the stacking grid this resolver validates against; the app feeds it through
    // RoomUpdateFacade.setStackingHeightMap
    public get heightMap(): StackingHeightMap {
        return this._heightMap;
    }

    // Click point -> the stand/sit/lay tile of a walkable furni, the object-surface
    // sibling of CoordResolver.screenToTile. A furni sprite covers more screen than
    // the tiles it owns, so the hit has to be projected back onto its footprint.
    // Undefined when the furni has no surface or the point lands outside it.
    public surfaceLocation(
        handle: RoomObjectHandle,
        pointer: SurfacePointer,
    ): IVector3D | undefined {
        const canStandOn =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureCanStandOn) ===
            1;
        const canSitOn =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureCanSitOn) ===
            1;
        const canLayOn =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureCanLayOn) ===
            1;

        if (!canStandOn && !canSitOn && !canLayOn) return undefined;

        const location = handle.location;
        const direction = handle.direction;

        // a missing size is 0, clamped to 1 below — without the fallback the
        // projection arithmetic would run on undefined and yield NaN coordinates
        let sizeX =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeX) ?? 0;
        let sizeY =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeY) ?? 0;
        const sizeZ =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeZ) ?? 0;

        if (direction.x === 90 || direction.x === 270) [sizeX, sizeY] = [sizeY, sizeX];

        if (sizeX < 1) sizeX = 1;
        if (sizeY < 1) sizeY = 1;

        // sitting drops the surface half a tile, so the un-projection has to start
        // half a tile lower to land on the same cell
        const scale = this._getScale();
        const sitOffset = canSitOn ? 0.5 : 0;
        const scaledX =
            (scale / 2 + pointer.spriteOffsetX + pointer.localX) / (scale / 4);
        const scaledY =
            (pointer.spriteOffsetY +
                pointer.localY +
                ((sizeZ - sitOffset) * scale) / 2) /
            (scale / 4);
        const gridX = (scaledX + 2 * scaledY) / 4;
        const gridY = (scaledX - 2 * scaledY) / 4;
        const x = Math.floor(location.x + gridX);
        const y = Math.floor(location.y - gridY + 1);

        if (
            x < location.x ||
            x >= location.x + sizeX ||
            y < location.y ||
            y >= location.y + sizeY
        )
            return undefined;

        return new Vector3d(x, y, canSitOn ? sizeZ - 0.5 : sizeZ);
    }

    // Build-mode drag target: the tile the furni may actually land on, at the grid's
    // height. Undefined when the footprint is blocked.
    public validateFurnitureLocation(
        handle: RoomObjectHandle,
        location: IVector3D,
        prevLocation: IVector3D,
        prevDirection: IVector3D,
    ): IVector3D | undefined {
        // unmoved and unturned: nothing to validate, keep the object where it is
        if (
            location.x === prevLocation.x &&
            location.y === prevLocation.y &&
            handle.direction.x === prevDirection.x
        ) {
            const unchanged = new Vector3d();

            unchanged.assign(prevLocation);

            return unchanged;
        }

        let sizeX =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeX) ?? 0;
        let sizeY =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeY) ?? 0;

        if (sizeX < 1) sizeX = 1;
        if (sizeY < 1) sizeY = 1;

        let prevSizeX = sizeX;
        let prevSizeY = sizeY;

        if (SurfaceResolver.isSideways(handle.direction.x))
            [sizeX, sizeY] = [sizeY, sizeX];
        if (SurfaceResolver.isSideways(prevDirection.x))
            [prevSizeX, prevSizeY] = [prevSizeY, prevSizeX];

        const stackable =
            handle.getModelValue<number>(
                RoomObjectVariableEnum.FurnitureAlwaysStackable,
            ) === 1;

        if (
            !this._heightMap.validateLocation(
                location.x,
                location.y,
                sizeX,
                sizeY,
                prevLocation.x,
                prevLocation.y,
                prevSizeX,
                prevSizeY,
                stackable,
            )
        )
            return undefined;

        return new Vector3d(
            location.x,
            location.y,
            this._heightMap.getTileHeight(location.x, location.y),
        );
    }

    // Wall-item drag target: the pointer's (posX,posY) along the wall's width/height
    // axes, clamped so the item stays fully on the wall, resolved back to world space.
    public validateWallItemLocation(
        handle: RoomObjectHandle,
        origin: IVector3D,
        wallWidth: IVector3D,
        wallHeight: IVector3D,
        posX: number,
        posY: number,
    ): IVector3D | undefined {
        // missing sizes are 0: the clamps below then treat the item as a point,
        // instead of running every comparison against NaN and never clamping
        const furniSizeX =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeX) ?? 0;
        const furniSizeZ =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeZ) ?? 0;
        const furniCenterZ =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureCenterZ) ?? 0;

        // posX is the item's centre, posY its base, hence the asymmetric margins
        const halfW = furniSizeX / 2;
        const maxX = wallWidth.length - halfW;
        const maxY = wallHeight.length - (furniSizeZ - furniCenterZ);

        if (posX < halfW || posX > maxX || posY < furniCenterZ || posY > maxY) {
            if (posX < halfW && posX <= maxX) posX = halfW;
            else if (posX >= halfW && posX > maxX) posX = maxX;

            if (posY < furniCenterZ && posY <= maxY) posY = furniCenterZ;
            else if (posY >= furniCenterZ && posY > maxY) posY = maxY;
        }

        // a wall shorter than the item leaves no legal spot, so the clamp above cannot
        // fix it and the position stays out of range
        if (posX < halfW || posX > maxX || posY < furniCenterZ || posY > maxY)
            return undefined;

        return Vector3d.sum(
            origin,
            Vector3d.sum(
                Vector3d.product(wallWidth, posX / wallWidth.length),
                Vector3d.product(wallHeight, posY / wallHeight.length),
            ),
        );
    }

    // May the object turn to face goalDirection where it stands? A half-turn never
    // changes the footprint, so it is always allowed.
    public isValidLocation(
        handle: RoomObjectHandle,
        goalDirection: IVector3D,
    ): boolean {
        const direction = handle.direction;
        const location = handle.location;

        if (direction.x % 180 === goalDirection.x % 180) return true;

        let sizeX =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeX) ?? 0;
        let sizeY =
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureSizeY) ?? 0;

        if (sizeX < 1) sizeX = 1;
        if (sizeY < 1) sizeY = 1;

        let prevSizeX = sizeX;
        let prevSizeY = sizeY;

        if (SurfaceResolver.isSideways(goalDirection.x))
            [sizeX, sizeY] = [sizeY, sizeX];
        if (SurfaceResolver.isSideways(direction.x))
            [prevSizeX, prevSizeY] = [prevSizeY, prevSizeX];

        const alwaysStackable =
            handle.getModelValue<number>(
                RoomObjectVariableEnum.FurnitureAlwaysStackable,
            ) === 1;

        return this._heightMap.validateLocation(
            location.x,
            location.y,
            sizeX,
            sizeY,
            location.x,
            location.y,
            prevSizeX,
            prevSizeY,
            alwaysStackable,
            location.z,
        );
    }

    // Next entry in the object's allowed-directions ring. An angle that is not in the
    // ring snaps to the next one clockwise before stepping, so a rotate always moves.
    public getValidRoomObjectDirection(
        handle: RoomObjectHandle,
        forward: boolean,
    ): number {
        const key =
            handle.type === RoomObjectUserTypeName.MonsterPlant
                ? RoomObjectVariableEnum.PetAllowedDirections
                : RoomObjectVariableEnum.FurnitureAllowedDirections;

        const allowedDirections = handle.getModelValue<number[]>(key);
        const direction = handle.direction.x;

        if (!allowedDirections?.length) return direction;

        let index = allowedDirections.indexOf(direction);

        if (index < 0) {
            const insertAt = allowedDirections.findIndex(
                allowed => direction <= allowed,
            );

            index = insertAt < 0 ? 0 : insertAt;
        }

        index = forward
            ? (index + 1) % allowedDirections.length
            : (index - 1 + allowedDirections.length) % allowedDirections.length;

        return allowedDirections[index];
    }

    // Drag a floor item onto the tile under the pointer. The facing the drag started
    // with wins if its footprint fits; otherwise one step around the allowed ring is
    // tried; otherwise the object is left exactly as it was found.
    public moveFurnitureTo(
        handle: RoomObjectHandle,
        tile: TilePoint,
        origin: PlacementOrigin,
    ): boolean {
        const restore = new Vector3d();

        restore.assign(handle.direction);

        handle.setDirection(origin.direction);

        const target = new Vector3d(snapToTile(tile.tileX), snapToTile(tile.tileY), 0);
        // read back rather than reusing origin.direction: setDirection normalizes it
        const facing = new Vector3d();

        facing.assign(handle.direction);

        let location = this.validateFurnitureLocation(
            handle,
            target,
            origin.location,
            origin.direction,
        );

        if (!location) {
            facing.x = this.getValidRoomObjectDirection(handle, true);

            handle.setDirection(facing);

            location = this.validateFurnitureLocation(
                handle,
                target,
                origin.location,
                origin.direction,
            );
        }

        if (!location) {
            handle.setDirection(restore);

            return false;
        }

        handle.setLocation(location);
        handle.setDirection(facing);

        return true;
    }

    // Drag a wall item to the point on the wall the event resolved, clamped to it.
    public moveWallItemTo(handle: RoomObjectHandle, point: WallPoint): boolean {
        const location = this.validateWallItemLocation(
            handle,
            point.wallLocation,
            point.wallWidth,
            point.wallHeight,
            point.x,
            point.y,
        );

        if (!location) return false;

        handle.setLocation(location);
        handle.setDirection(new Vector3d(point.direction));

        return true;
    }

    // The facing a rotate would land on, or undefined when that facing does not fit
    // where the object stands. A type with no ring reports its own facing back, which
    // is "nothing to change" rather than "does not fit".
    public nextValidDirection(
        handle: RoomObjectHandle,
        forward: boolean,
    ): number | undefined {
        const direction = this.getValidRoomObjectDirection(handle, forward);

        return this.isValidLocation(handle, new Vector3d(direction))
            ? direction
            : undefined;
    }

    // First entry of the allowed ring — the facing a freshly dropped copy takes.
    // Undefined when the type does not constrain it. The caller applies it.
    public initialDirection(handle: RoomObjectHandle): number | undefined {
        const allowedDirections = handle.getModelValue<number[]>(
            RoomObjectVariableEnum.FurnitureAllowedDirections,
        );

        return allowedDirections?.length ? allowedDirections[0] : undefined;
    }

    // quadrants 1 and 3 face along Y, so the footprint's axes are swapped there
    private static isSideways(angle: number): boolean {
        const quadrant = Math.trunc((Math.trunc(angle + 45) % 360) / 90);

        return quadrant === 1 || quadrant === 3;
    }
}
