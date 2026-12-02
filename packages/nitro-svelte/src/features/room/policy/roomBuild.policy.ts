import type { RoomObjectMouseEvent } from '@nitrodevco/nitro-api';
import {
    NitroLogger,
    RoomControllerLevelEnum,
    SecurityLevelEnum,
    RoomObjectCategoryEnum,
    RoomObjectOperationType,
    RoomObjectTileMouseEvent,
    RoomObjectUserTypeName,
    RoomObjectVariableEnum,
    RoomObjectWallMouseEvent,
    Vector3d,
} from '@nitrodevco/nitro-api';
import type {
    RoomObjectHandle,
    RoomStage,
    SnapshotRequest,
} from '@nitrodevco/nitro-renderer';

import { user } from '#base/features/user/api';

import type {
    BuildInsert,
    BuildOperation,
    RoomBuildSession,
} from '../roomBuild.state.svelte';
import { roomBuild } from '../roomBuild.state.svelte';
import { room } from '../room.state.svelte';
import { roomSelection } from '../roomSelection.state.svelte';
import { iconRequestForInsert, iconRequestForObject } from './roomBuildIcon';
import type { RoomPolicyModule } from './RoomPolicy';

/*
 * Build mode: drag furniture around, rotate it, pick it up, drop new items in.
 *
 * The session owns the in-flight gesture as a plain field; roomBuild.operation is a
 * mirror for the UI. Handles are looked up per call and never stored — during a drag the
 * renderer may swap an object's content when assets land.
 *
 * Two boundaries: no packet is composed here (action methods on roomBuild.state do it),
 * and no geometry is computed here (every "may it go there" is a stage call —
 * CONTRIBUTION.md, Architecture).
 */

/** Wire rotations are eighths of a turn, always positive. */
const toRotation = (angle: number): number => (((angle / 45) % 8) + 8) % 8;

class RoomBuildSessionImpl implements RoomBuildSession {
    private current: BuildOperation | undefined;
    /** the drop waiting for the server's own copy of it to arrive */
    private placed: { objectId: number; category: RoomObjectCategoryEnum } | undefined;

    constructor(private readonly stage: RoomStage) {}

    // ---- permissions (UI gate only; the server re-checks every one of these) ----

    canPlace(): boolean {
        return roomBuild.canDecorate;
    }

    canManipulate(objectId: number, category: RoomObjectCategoryEnum): boolean {
        if (roomBuild.canDecorate) return true;
        if (category !== RoomObjectCategoryEnum.Unit || room.isSpectator) return false;

        const handle = this.handle(category, objectId);

        return (
            !!handle &&
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureOwnerId) ===
                user.userId
        );
    }

    // ---- starting a gesture ----

    beginMove(objectId: number, category: RoomObjectCategoryEnum): boolean {
        if (!this.handle(category, objectId)) return false;
        if (!this.canManipulate(objectId, category)) return false;

        // a gesture already running is abandoned, not stacked; look the handle up again
        // after, because ending a placement destroys its ghost object
        this.end(true);

        const handle = this.handle(category, objectId);

        if (!handle) return false;

        handle.setModelValue(RoomObjectVariableEnum.FurnitureAlphaMultiplier, 0.5);

        this.begin({
            kind: RoomObjectOperationType.OBJECT_MOVE,
            objectId,
            category,
            typeId:
                handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureTypeId) ??
                0,
            location: Vector3d.from(handle.location),
            direction: Vector3d.from(handle.direction),
            instanceData: '',
            stuffData: undefined,
            state: -1,
            animFrame: -1,
            posture: '',
            fromCatalog: false,
        });

        this.prepareIcon(iconRequestForObject(handle));

        return true;
    }

    beginInsert(insert: BuildInsert): boolean {
        this.end(true);

        // only another floor copy of the same type inherits the previous facing
        const inherited =
            insert.category === RoomObjectCategoryEnum.Floor
                ? roomBuild.inheritedFacing(insert.typeId)
                : undefined;

        if (inherited === undefined) roomBuild.forgetFacing();

        this.begin({
            kind: RoomObjectOperationType.OBJECT_PLACE,
            objectId: insert.objectId,
            category: insert.category,
            typeId: insert.typeId,
            // parked off-map: the ghost only appears once the cursor finds a tile
            location: new Vector3d(-100, -100, 0),
            direction: new Vector3d(inherited ?? 0),
            instanceData: insert.instanceData ?? '',
            stuffData: insert.stuffData,
            state: insert.state ?? -1,
            animFrame: insert.animFrame ?? -1,
            posture: insert.posture ?? '',
            fromCatalog: insert.fromCatalog ?? false,
        });

        this.prepareIcon(iconRequestForInsert(insert));

        return true;
    }

    // ---- dragging ----

    dragTo(event: RoomObjectMouseEvent): void {
        const operation = this.current;

        if (operation?.kind !== RoomObjectOperationType.OBJECT_MOVE) return;

        const handle = this.handle(operation.category, operation.objectId);

        // the object went away mid-drag (someone else picked it up)
        if (!handle) return this.end(false);

        let landed = false;

        if (
            operation.category === RoomObjectCategoryEnum.Floor ||
            operation.category === RoomObjectCategoryEnum.Unit
        ) {
            landed =
                event instanceof RoomObjectTileMouseEvent &&
                this.toTile(operation, event);
        } else if (operation.category === RoomObjectCategoryEnum.Wall) {
            landed =
                event instanceof RoomObjectWallMouseEvent &&
                this.stage.moveWallItemTo(operation.objectId, event);

            if (!landed) {
                handle.setLocation(operation.location);
                handle.setDirection(operation.direction);
            }

            // the mask follows the item: a wall item that is nowhere valid must stop
            // cutting its hole in the wall it used to hang on
            this.stage.updateWallItemMask(operation.objectId, landed);
        }

        this.showGhost(handle, landed);
    }

    previewPlace(event: RoomObjectMouseEvent): void {
        let operation = this.current;

        if (operation?.kind !== RoomObjectOperationType.OBJECT_PLACE) return;

        // the ghost is created on the first event that could accept it, and destroyed
        // again the moment the cursor leaves somewhere it fits
        let handle = this.handle(operation.category, operation.objectId);

        if (!handle) {
            handle = this.spawnGhost(operation, event);

            if (!handle) return;

            // spawning may adopt the type's own starting facing into the gesture
            operation = this.current;

            if (operation?.kind !== RoomObjectOperationType.OBJECT_PLACE) return;

            handle.setModelValue(RoomObjectVariableEnum.FurnitureAlphaMultiplier, 0.5);
        }

        let landed = false;

        switch (operation.category) {
            case RoomObjectCategoryEnum.Floor:
                landed =
                    event instanceof RoomObjectTileMouseEvent &&
                    this.toTile(operation, event);
                break;
            case RoomObjectCategoryEnum.Wall:
                landed =
                    event instanceof RoomObjectWallMouseEvent &&
                    this.stage.moveWallItemTo(operation.objectId, event);

                this.stage.updateWallItemMask(operation.objectId, landed);
                break;
            case RoomObjectCategoryEnum.Unit:
                landed =
                    event instanceof RoomObjectTileMouseEvent &&
                    this.stage.moveUnitTo(operation.objectId, event);
                break;
        }

        if (!landed) this.stage.removeObject(operation.objectId, operation.category);

        roomBuild.setIconVisible(!landed);
    }

    // ---- committing ----

    commitMove(): void {
        const operation = this.current;

        if (operation?.kind !== RoomObjectOperationType.OBJECT_MOVE) return;

        if (!this.canManipulate(operation.objectId, operation.category)) {
            this.end(true);
            return;
        }
        const handle = this.handle(operation.category, operation.objectId);

        if (handle) {
            const location = handle.location;
            const angle = handle.direction.x % 360;

            if (operation.category === RoomObjectCategoryEnum.Floor) {
                roomBuild.moveFloorItem(
                    operation.objectId,
                    location.x,
                    location.y,
                    angle / 45,
                );
            } else if (operation.category === RoomObjectCategoryEnum.Wall) {
                const wallPosition =
                    this.stage.wallProtocol?.serializeLocation(
                        location.x,
                        location.y,
                        location.z,
                        angle,
                    ) ?? '';

                // an unresolvable wall means no packet at all; legacy sent the empty
                // string and let the server drop it
                if (wallPosition)
                    roomBuild.moveWallItem(operation.objectId, wallPosition);
            }
        }

        // committed: the server's echo is what moves it for real, so nothing is restored
        this.end(false);
    }

    commitPlace(isTileEvent: boolean, isWallEvent: boolean): void {
        const operation = this.current;

        if (operation?.kind !== RoomObjectOperationType.OBJECT_PLACE) return;

        const handle = this.handle(operation.category, operation.objectId);
        const placedInRoom = !!handle;

        let x = 0;
        let y = 0;
        let z = 0;
        let rotation = 0;
        let wallLocation = '';

        if (handle) {
            const location = handle.location;
            const angle = handle.direction.x;

            x = location.x;
            y = location.y;
            z = location.z;
            rotation = toRotation(angle);

            if (operation.category === RoomObjectCategoryEnum.Wall) {
                wallLocation =
                    this.stage.wallProtocol?.serializeLocation(x, y, z, angle) ?? '';
            }

            if (!operation.fromCatalog)
                this.sendPlacement(operation, wallLocation, x, y, rotation, handle);

            // a run of the same floor item keeps the facing the last copy ended with
            if (operation.category === RoomObjectCategoryEnum.Floor)
                roomBuild.rememberFacing(operation.typeId, angle);
        }

        // claimed here, consumed when the server's own copy arrives, so the drop ends up
        // selected under the cursor instead of the ghost that went
        this.placed = { objectId: operation.objectId, category: operation.category };

        this.end(true);

        this.stage.events.emit('object-placed', {
            objectId: operation.objectId,
            category: operation.category,
            wallLocation,
            x,
            y,
            z,
            direction: rotation,
            placedInRoom,
            isTileEvent,
            isWallEvent,
            instanceData: operation.instanceData,
        });
    }

    placeOnUser(objectId: number, category: RoomObjectCategoryEnum): void {
        this.stage.events.emit('object-placed-on-user', {
            objectId,
            category,
            placedOnObjectId: objectId,
            placedOnCategory: category,
        });
    }

    // ---- one-shot verbs ----

    rotate(objectId: number, category: RoomObjectCategoryEnum, forward: boolean): void {
        const handle = this.handle(category, objectId);

        if (handle && this.canManipulate(objectId, category)) {
            // undefined means the turn does not fit: a taller neighbour can leave an item
            // room to stand but not to swing its footprint round
            const direction = this.stage.nextValidDirection(
                objectId,
                category,
                forward,
            );

            // pets rotate through MovePetComposer, which neither this client nor
            // turbo-cloud implements — both sides are empty stubs
            if (
                direction !== undefined &&
                handle.type !== RoomObjectUserTypeName.MonsterPlant
            ) {
                const location = handle.location;

                roomBuild.moveFloorItem(
                    objectId,
                    location.x,
                    location.y,
                    direction / 45,
                );
            }
        }

        // rotating ends whatever drag was running, matching the original client
        this.end(true);
    }

    requestPickup(objectId: number, category: RoomObjectCategoryEnum): void {
        const handle = this.handle(category, objectId);
        if (
            handle &&
            !room.isSpectator &&
            (category === RoomObjectCategoryEnum.Unit ||
                (user.userId > 0 &&
                    handle.getModelValue<number>(
                        RoomObjectVariableEnum.FurnitureOwnerId,
                    ) === user.userId) ||
                room.isOwner ||
                room.controllerLevel >= RoomControllerLevelEnum.GuildAdmin ||
                user.securityLevel >= SecurityLevelEnum.Moderator)
        )
            roomBuild.pickUp(objectId, category);

        this.end(true);
    }

    cancel(): void {
        const operation = this.current;
        this.end(true);
        if (
            operation?.kind === RoomObjectOperationType.OBJECT_PLACE &&
            operation.category === RoomObjectCategoryEnum.Unit
        ) {
            this.stage.events.emit('object-placed', {
                objectId: operation.objectId,
                category: operation.category,
                instanceData: operation.instanceData,
                x: 0,
                y: 0,
                z: 0,
                direction: 0,
                wallLocation: '',
                placedInRoom: false,
                isTileEvent: false,
                isWallEvent: false,
            });
        }
    }

    // ---- lifetime ----

    /*
     * The server removed the object out from under a live drag: drop the gesture without
     * touching it, or the restore path writes a location onto a handle that no longer
     * resolves. Only moves care — a placement's ghost removals are this policy's own.
     */
    onObjectRemoved(objectId: number, category: RoomObjectCategoryEnum): void {
        const operation = this.current;

        if (operation?.kind !== RoomObjectOperationType.OBJECT_MOVE) return;
        if (operation.objectId !== objectId || operation.category !== category) return;

        this.end(false);
    }

    /** The server's copy of a just-dropped item: select it, as if it had been clicked. */
    onObjectAdded(objectId: number, category: RoomObjectCategoryEnum): void {
        const placed = this.placed;

        if (!placed || placed.objectId !== objectId || placed.category !== category)
            return;

        this.placed = undefined;

        roomSelection.select(this.stage, objectId, category);
    }

    /** Runs while the stage is still alive (RoomPolicy is disposed before RoomStage), so
     *  an unfinished drag is genuinely put back. */
    dispose(): void {
        this.end(true);

        this.placed = undefined;
    }

    // ---- internals ----

    private handle(
        category: RoomObjectCategoryEnum,
        objectId: number,
    ): RoomObjectHandle | undefined {
        return this.stage.objects.get(category, objectId);
    }

    private toTile(
        operation: BuildOperation,
        event: RoomObjectTileMouseEvent,
    ): boolean {
        return this.stage.moveFloorItemTo(
            operation.objectId,
            operation.category,
            event,
            {
                location: operation.location,
                direction: operation.direction,
            },
        );
    }

    private begin(operation: BuildOperation): void {
        this.current = operation;

        roomBuild.setOperation(operation);

        // the click that commits a gesture lands on the room background; without this the
        // selection policy would read it as "clicked away"
        roomSelection.setOperationActive(true);
    }

    private end(restore: boolean): void {
        const operation = this.current;

        if (!operation) return;

        // cleared first: removing a ghost re-enters through 'object-removed'
        this.current = undefined;

        roomBuild.setOperation(undefined);
        roomBuild.clearIcon();
        roomSelection.setOperationActive(false);

        if (operation.kind === RoomObjectOperationType.OBJECT_MOVE) {
            const handle = this.handle(operation.category, operation.objectId);

            if (handle) {
                if (restore) {
                    handle.setLocation(operation.location);
                    handle.setDirection(operation.direction);
                }

                handle.setModelValue(
                    RoomObjectVariableEnum.FurnitureAlphaMultiplier,
                    1,
                );
            }

            if (operation.category === RoomObjectCategoryEnum.Wall)
                this.stage.updateWallItemMask(operation.objectId, true);

            return;
        }

        // an armed placement's ghost is client-only and never survives the gesture: a
        // committed drop is replaced by the server's own copy moments later
        switch (operation.category) {
            case RoomObjectCategoryEnum.Floor:
            case RoomObjectCategoryEnum.Wall:
            case RoomObjectCategoryEnum.Unit:
                this.stage.removeObject(operation.objectId, operation.category);
                break;
        }
    }

    /** Half-transparent where it can land, invisible with a cursor icon where it cannot. */
    private showGhost(handle: RoomObjectHandle, landed: boolean): void {
        roomBuild.setIconVisible(!landed);

        handle.setModelValue(
            RoomObjectVariableEnum.FurnitureAlphaMultiplier,
            landed ? 0.5 : 0,
        );
    }

    /** Floor and wall ghosts come from their type id; units carry a figure string. */
    private spawnGhost(
        operation: BuildOperation,
        event: RoomObjectMouseEvent,
    ): RoomObjectHandle | undefined {
        if (event instanceof RoomObjectTileMouseEvent) {
            if (operation.category === RoomObjectCategoryEnum.Floor) {
                this.stage.addFurnitureFloorByTypeId(
                    operation.objectId,
                    operation.typeId,
                    operation.location,
                    operation.direction,
                    0,
                    operation.stuffData,
                    parseFloat(operation.instanceData),
                    -1,
                    0,
                    0,
                    '',
                    false,
                );
            } else if (operation.category === RoomObjectCategoryEnum.Unit) {
                this.stage.addRoomObjectUser(
                    operation.objectId,
                    new Vector3d(),
                    new Vector3d(180),
                    180,
                    operation.typeId,
                    operation.instanceData,
                );

                if (operation.posture) {
                    this.handle(operation.category, operation.objectId)?.setModelValue(
                        RoomObjectVariableEnum.FigurePosture,
                        operation.posture,
                    );
                }
            }
        } else if (
            event instanceof RoomObjectWallMouseEvent &&
            operation.category === RoomObjectCategoryEnum.Wall
        ) {
            this.stage.addFurnitureWallByVector(
                operation.objectId,
                operation.typeId,
                operation.location,
                operation.direction,
                0,
                operation.instanceData,
            );
        }

        const handle = this.handle(operation.category, operation.objectId);

        if (!handle) return undefined;

        // adopt the type's own starting facing when the drop has not inherited one, or an
        // item whose 0-degree footprint happens to fit is droppable facing a direction its
        // type does not allow
        if (
            operation.category === RoomObjectCategoryEnum.Floor &&
            operation.direction.x === 0
        ) {
            const facing = this.stage.initialDirection(
                operation.objectId,
                operation.category,
            );

            if (facing !== undefined && facing !== 0) {
                handle.setDirection(new Vector3d(facing));

                this.begin({ ...operation, direction: new Vector3d(facing) });
            }
        }

        return handle;
    }

    /*
     * An unresolvable type has no icon, and the snapshot is taken off a live renderer the
     * gesture can outlive — leaving the room mid-drag tears it down while the render is in
     * flight. Either way the drop still works, it just has no ghost: showGhost and
     * setIconVisible both tolerate a missing one.
     */
    private prepareIcon(request: SnapshotRequest | undefined): void {
        if (!request) return;

        roomBuild
            .prepareIcon(request)
            .catch(err => NitroLogger.error('Mover icon snapshot failed', err));
    }

    private sendPlacement(
        operation: BuildOperation,
        wallLocation: string,
        x: number,
        y: number,
        rotation: number,
        handle: RoomObjectHandle,
    ): void {
        if (operation.category === RoomObjectCategoryEnum.Unit) {
            roomBuild.placeUnit(
                operation.typeId,
                -operation.objectId,
                Math.trunc(x),
                Math.trunc(y),
            );
            return;
        }
        if (
            handle.getModelValue<string>(RoomObjectVariableEnum.FurnitureIsStickie) !==
            undefined
        )
            return;

        roomBuild.placeItem(
            operation.objectId,
            operation.category,
            wallLocation,
            Math.trunc(x),
            Math.trunc(y),
            rotation,
        );
    }
}

export const roomBuildPolicy: RoomPolicyModule = ctx => {
    const session = new RoomBuildSessionImpl(ctx.stage);

    roomBuild.attach(session);

    // In build mode a press must grab the furniture under it, not start a camera pan. The
    // picker's gate is engine state outside the scene graph, so the previous value is
    // captured and put back through the disposer.
    const previousGate = ctx.stage.pointer.isDragStartBlocked;

    ctx.stage.pointer.isDragStartBlocked = () => roomBuild.isDecorating;

    ctx.on('object-removed', ({ objectId, category }) =>
        session.onObjectRemoved(objectId, category),
    );
    ctx.on('object-added', ({ objectId, category }) =>
        session.onObjectAdded(objectId, category),
    );

    ctx.disposer.add(() => {
        // the object is restored BEFORE anything is unhooked, so a half-finished drag
        // cannot outlive the room as a floating item, a stuck wall mask or a glued icon
        session.dispose();

        ctx.stage.pointer.isDragStartBlocked = previousGate;

        roomBuild.detach(session);
    });
};
