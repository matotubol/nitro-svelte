import type {
    IObjectData,
    IVector3D,
    RoomObjectUserType,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import {
    FurnitureUsagePolicyEnum,
    LegacyDataType,
    RoomObjectCategoryEnum,
    Vector3d,
    WiredEasing,
} from '@nitrodevco/nitro-api';

import { GetRoomContentLoader } from '../../room/GetRoomContentLoader';
import { WallProtocol } from '../coords/WallProtocol';
import type { StackingHeightUpdate } from '../interaction/StackingHeightMap';
import type { RoomStage } from './RoomStage';

// Thin verb table over RoomStage — the host packet bridge calls ONLY this surface.
// Floor/wall furniture family complete (M2); user/bot/pet family complete (M3).
export class RoomUpdateFacade {
    private _room: RoomStage;

    constructor(room: RoomStage) {
        this._room = room;
    }

    public setWorldType(worldType: string): void {
        this._room.setWorldType(worldType);
    }

    // ---- floor plan (M1) ----

    public setEntryTile(x: number, y: number, dir: number): void {
        this._room.setEntryTile(x, y, dir);
    }

    public setPlaneTypes(
        floorType?: string,
        wallType?: string,
        landscapeType?: string,
    ): void {
        this._room.setPlaneTypes(floorType, wallType, landscapeType);
    }

    public setPlaneVisibility(
        wallsVisible: boolean,
        floorVisible: boolean = true,
    ): void {
        this._room.setPlaneVisibility(wallsVisible, floorVisible);
    }

    public setPlaneThickness(wallThickness: number, floorThickness: number): void {
        this._room.setPlaneThickness(wallThickness, floorThickness);
    }

    public setBackgroundColor(color: number, backgroundOnly: boolean = true): void {
        this._room.setBackgroundColor(color, backgroundOnly);
    }

    // ---- stacking height map (R1) ----

    // HeightMapMessage, forwarded whole: `heights` are the wire's packed shorts and
    // the engine decodes them, the same split parseFloorPlan uses for modelData
    public setStackingHeightMap(
        width: number,
        height: number,
        heights: readonly number[],
    ): void {
        this._room.surfaces.heightMap.setMap(width, height, heights);
    }

    // HeightMapUpdateMessage: the packet's heightUpdates array, unchanged
    public updateStackingHeights(updates: readonly StackingHeightUpdate[]): void {
        this._room.surfaces.heightMap.applyUpdates(updates);
    }

    // ---- floor furniture ----

    public addFloorItem(
        objectId: number,
        typeId: number,
        typeName: string | undefined,
        location: IVector3D,
        direction: IVector3D,
        state: number,
        objectData: IObjectData | undefined,
        extra: number,
        expires: number,
        usagePolicy: FurnitureUsagePolicyEnum,
        ownerId: number,
        ownerName: string,
        stackHeight: number,
    ): boolean {
        if (typeName) {
            return this._room.addFurnitureFloorByTypeName(
                objectId,
                typeName,
                location,
                direction,
                state,
                objectData,
                extra,
                expires,
                usagePolicy,
                ownerId,
                ownerName,
                true,
                stackHeight,
                typeId,
            );
        }

        return this._room.addFurnitureFloorByTypeId(
            objectId,
            typeId,
            location,
            direction,
            state,
            objectData,
            extra,
            expires,
            usagePolicy,
            ownerId,
            ownerName,
            true,
            stackHeight,
        );
    }

    public updateFloorItem(
        objectId: number,
        location: IVector3D | undefined,
        direction: IVector3D | undefined,
        state: number,
        objectData?: IObjectData,
        extra?: number,
    ): boolean {
        return this._room.updateRoomObjectFloor(
            objectId,
            location,
            direction,
            state,
            objectData,
            extra,
        );
    }

    // dice/one-way-gate style value pushes carry no stuff data on the wire
    public updateFloorItemValue(objectId: number, value: number): boolean {
        return this._room.updateRoomObjectFloor(
            objectId,
            undefined,
            undefined,
            value,
            new LegacyDataType(),
        );
    }

    public updateFloorItemHeight(objectId: number, height: number): boolean {
        return this._room.updateRoomObjectFloorHeight(objectId, height);
    }

    public updateFloorItemExpiry(objectId: number, expires: number): boolean {
        return this._room.updateRoomObjectFloorExpiration(objectId, expires);
    }

    public removeFloorItem(objectId: number): void {
        this._room.removeObject(objectId, RoomObjectCategoryEnum.Floor);
    }

    // roller slide (SlideObjectBundle): raw heights, no pixel rounding
    public slideFloorItem(
        objectId: number,
        source: IVector3D,
        target: IVector3D,
    ): boolean {
        return this._room.slideObject(
            objectId,
            RoomObjectCategoryEnum.Floor,
            source,
            target,
            undefined,
            undefined,
        );
    }

    // wired movement: locations rounded so the object lands on a whole pixel
    public wiredMoveFloorItem(
        objectId: number,
        source: IVector3D,
        target: IVector3D,
        direction: IVector3D | undefined,
        animationTime: number,
        easing: WiredEasing = WiredEasing.Linear,
    ): boolean {
        return this._room.slideObject(
            objectId,
            RoomObjectCategoryEnum.Floor,
            this._room.roundSlideLocation(source),
            this._room.roundSlideLocation(target),
            direction,
            animationTime,
            easing,
        );
    }

    public toggleFloorItemState(objectId: number): boolean {
        return this._room.toggleRoomObjectState(objectId, RoomObjectCategoryEnum.Floor);
    }

    // ---- wall furniture ----

    public addWallItem(
        objectId: number,
        typeId: number,
        wallPosition: string,
        state: number,
        data: string,
        expires: number,
        usagePolicy: FurnitureUsagePolicyEnum,
        ownerId: number,
        ownerName: string,
    ): boolean {
        return this._room.addFurnitureWall(
            objectId,
            typeId,
            wallPosition,
            state,
            data,
            expires,
            usagePolicy,
            ownerId,
            ownerName,
            true,
        );
    }

    public updateWallItem(
        objectId: number,
        wallPosition: string,
        state: number,
        data: string,
    ): boolean {
        return this._room.updateRoomObjectWall(objectId, wallPosition, state, data);
    }

    public updateWallItemState(objectId: number, state: number, data: string): boolean {
        return this._room.updateRoomObjectWallState(objectId, state, data);
    }

    public updateWallItemData(objectId: number, data: string): boolean {
        return this._room.updateRoomObjectWallItemData(objectId, data);
    }

    public updateWallItemExpiry(objectId: number, expires: number): boolean {
        return this._room.updateRoomObjectWallExpiration(objectId, expires);
    }

    public removeWallItem(objectId: number): void {
        this._room.removeObject(objectId, RoomObjectCategoryEnum.Wall);
    }

    public wiredMoveWallItem(
        objectId: number,
        sourceX: number,
        sourceY: number,
        sourceOffsetX: number,
        sourceOffsetY: number,
        targetX: number,
        targetY: number,
        targetOffsetX: number,
        targetOffsetY: number,
        isDirectionRight: boolean,
        animationTime: number,
        easing: WiredEasing = WiredEasing.Linear,
    ): boolean {
        // legacy quirk kept: isDirectionRight picks LEFT ('l'), otherwise RIGHT
        const direction = isDirectionRight ? WallProtocol.LEFT : WallProtocol.RIGHT;
        const source = this._room.resolveWallGridLocation(
            sourceX,
            sourceY,
            sourceOffsetX,
            sourceOffsetY,
            direction,
        );
        const target = this._room.resolveWallGridLocation(
            targetX,
            targetY,
            targetOffsetX,
            targetOffsetY,
            direction,
        );

        if (!source || !target) return false;

        return this._room.slideObject(
            objectId,
            RoomObjectCategoryEnum.Wall,
            this._room.roundSlideLocation(source),
            this._room.roundSlideLocation(target),
            undefined,
            animationTime,
            easing,
        );
    }

    // ---- users / bots / pets ----

    public addUser(
        objectId: number,
        location: IVector3D,
        direction: IVector3D,
        headDirection: number,
        type: RoomObjectUserType,
        figure: string,
        gender?: string,
    ): boolean {
        return this._room.addRoomObjectUser(
            objectId,
            location,
            direction,
            headDirection,
            type,
            figure,
            gender,
        );
    }

    public removeUser(objectId: number): void {
        this._room.removeObject(objectId, RoomObjectCategoryEnum.Unit);
    }

    // full status update (UserUpdateMessage): move/teleport, sit/lay base offset, rotations
    public updateUser(
        objectId: number,
        location: IVector3D,
        target: IVector3D | undefined,
        canStandUp: boolean,
        baseY: number,
        direction: IVector3D,
        headDirection: number,
        skateJump: boolean = false,
    ): boolean {
        return this._room.updateRoomObjectUser(
            objectId,
            location,
            target,
            canStandUp,
            baseY,
            direction,
            headDirection,
            NaN,
            WiredEasing.Linear,
            skateJump ? 0.5 : 0,
        );
    }

    public updateUserOwn(objectId: number): boolean {
        return this._room.updateRoomObjectUserOwn(objectId);
    }

    public updateUserAction(
        objectId: number,
        action: RoomObjectVariableEnum,
        value: number,
        parameter: string = '',
    ): boolean {
        return this._room.updateRoomObjectUserAction(
            objectId,
            action,
            value,
            parameter,
        );
    }

    public updateUserFigure(
        objectId: number,
        figure: string,
        gender: string = '',
        subType: string = '',
        isRiding: boolean = false,
    ): boolean {
        return this._room.updateRoomObjectUserFigure(
            objectId,
            figure,
            gender,
            subType,
            isRiding,
        );
    }

    public updateUserFlatControl(objectId: number, level: string): boolean {
        return this._room.updateRoomObjectUserFlatControl(objectId, level);
    }

    public updateUserEffect(
        objectId: number,
        effectId: number,
        delay: number = 0,
    ): boolean {
        return this._room.updateRoomObjectUserEffect(objectId, effectId, delay);
    }

    public updateUserGesture(objectId: number, gestureId: number): boolean {
        return this._room.updateRoomObjectUserGesture(objectId, gestureId);
    }

    public updateUserPetGesture(objectId: number, gesture: string): boolean {
        return this._room.updateRoomObjectUserPetGesture(objectId, gesture);
    }

    public slideUser(objectId: number, source: IVector3D, target: IVector3D): boolean {
        return this._room.updateRoomObjectUser(objectId, source, target);
    }

    public wiredMoveUser(
        objectId: number,
        source: IVector3D,
        target: IVector3D,
        canStandUp: boolean,
        direction: IVector3D,
        headDirection: number,
        animationTime: number,
        easing: WiredEasing = WiredEasing.Linear,
    ): boolean {
        return this._room.updateRoomObjectUser(
            objectId,
            this._room.roundSlideLocation(source),
            this._room.roundSlideLocation(target),
            canStandUp,
            0,
            direction,
            headDirection,
            animationTime,
            easing,
        );
    }

    public updateUserDirection(
        objectId: number,
        bodyRotation: number,
        headRotation: number,
    ): boolean {
        return this._room.updateRoomObjectUserDirection(
            objectId,
            new Vector3d((bodyRotation % 8) * 45),
            (headRotation % 8) * 45,
        );
    }

    public updateUserPosture(
        objectId: number,
        posture: string,
        parameter: string = '',
    ): boolean {
        return this._room.updateRoomObjectUserPosture(objectId, posture, parameter);
    }

    // ---- content aliases ----

    public setFurnitureAliases(aliases: { alias: string; original: string }[]): void {
        const loader = GetRoomContentLoader();

        for (const entry of aliases)
            loader.setAssetAliasName(entry.alias, entry.original);
    }
}
