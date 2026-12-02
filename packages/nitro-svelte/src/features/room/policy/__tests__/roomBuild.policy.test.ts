import type { IRoomObject, IOutgoingPacket } from '@nitrodevco/nitro-api';
import {
    RoomObjectCategoryEnum,
    RoomObjectMouseEvent,
    RoomObjectOperationType,
    RoomObjectTileMouseEvent,
    Vector3d,
} from '@nitrodevco/nitro-api';
import {
    MoveObjectComposer,
    PickupObjectComposer,
    PlaceObjectComposer,
} from '@nitrodevco/nitro-packets';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { user } from '#base/features/user/api';
import { socket } from '#base/runtime/net/socket.svelte';

import { room } from '../../room.state.svelte';
import { roomBuild } from '../../roomBuild.state.svelte';
import { roomSelection } from '../../roomSelection.state.svelte';
import { roomBuildPolicy } from '../roomBuild.policy';
import { RoomPolicy } from '../RoomPolicy';
import { FakeBuildStage } from './buildStageDouble';

const OWNER_ID = 'furniture_owner_id';
const TYPE_ID = 'furniture_type_id';

const fakeRoomObject = (id: number, type: string): IRoomObject =>
    ({ id, type }) as unknown as IRoomObject;

const tileEvent = (tileX: number, tileY: number): RoomObjectTileMouseEvent =>
    new RoomObjectTileMouseEvent(
        RoomObjectMouseEvent.MOUSE_MOVE,
        fakeRoomObject(-1, 'room'),
        1,
        tileX,
        tileY,
        0,
    );

let sent: IOutgoingPacket<object>[] = [];

const setup = (): { stage: FakeBuildStage; policy: RoomPolicy } => {
    const stage = new FakeBuildStage();
    const policy = new RoomPolicy(stage.asStage(), [roomBuildPolicy], {
        frames: stage.asFrameEmitter(),
        canvas: stage.canvas,
    });

    return { stage, policy };
};

describe('roomBuild.policy', () => {
    beforeEach(() => {
        sent = [];

        vi.spyOn(socket, 'send').mockImplementation(packet => {
            sent.push(packet);
        });

        // the snapshot service needs a live NitroStage; the icon's *state* is
        // asserted directly, so only the render is stubbed out
        vi.spyOn(roomBuild, 'prepareIcon').mockResolvedValue(undefined);

        roomBuild.reset();
        roomSelection.reset();
        // the player owns the room, which is what makes build mode reachable
        room.setOwner(true);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        roomBuild.reset();
        roomSelection.reset();
        room.setOwner(false);
    });

    it('drags a floor item to a new tile and commits it as one MoveObject', () => {
        const { stage } = setup();
        const handle = stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair', {
            [TYPE_ID]: 42,
        });

        handle.location = new Vector3d(1, 1, 0);
        handle.direction = new Vector3d(90);

        expect(roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor)).toBe(true);
        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_MOVE);
        // the click that commits lands on the room background; selection must not
        // read it as "clicked away"
        expect(roomSelection.isOperationActive).toBe(true);
        expect(handle.alpha).toBe(0.5);

        roomBuild.dragTo(tileEvent(4, 5));

        expect(handle.location.x).toBe(4);
        expect(handle.location.y).toBe(5);
        expect(roomBuild.isMoverIconVisible).toBe(false);

        roomBuild.commitMove();

        expect(sent).toHaveLength(1);
        expect(sent[0]).toBeInstanceOf(MoveObjectComposer);
        expect(sent[0].compose()).toEqual([7, 4, 5, 2]);

        // committed, so the ghost stays where it was dropped and goes opaque again
        expect(handle.location.x).toBe(4);
        expect(handle.alpha).toBe(1);
        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_UNDEFINED);
        expect(roomSelection.isOperationActive).toBe(false);
    });

    it('shows the mover icon and hides the ghost over a tile it cannot use', () => {
        const { stage } = setup();
        const handle = stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair');

        stage.placement.floorTile = x => x !== 9;

        roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor);
        roomBuild.dragTo(tileEvent(9, 2));

        expect(roomBuild.isMoverIconVisible).toBe(true);
        expect(handle.alpha).toBe(0);

        roomBuild.dragTo(tileEvent(3, 2));

        expect(roomBuild.isMoverIconVisible).toBe(false);
        expect(handle.alpha).toBe(0.5);
    });

    it('spawns a placement ghost on the first tile and drops it as one PlaceObject', () => {
        const { stage } = setup();

        roomBuild.beginInsert({
            objectId: 31,
            category: RoomObjectCategoryEnum.Floor,
            typeId: 88,
        });

        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_PLACE);
        expect(stage.peek(31, RoomObjectCategoryEnum.Floor)).toBeUndefined();

        roomBuild.previewPlace(tileEvent(6, 3));

        const ghost = stage.peek(31, RoomObjectCategoryEnum.Floor);

        expect(ghost?.location.x).toBe(6);
        expect(ghost?.alpha).toBe(0.5);

        roomBuild.commitPlace(true, false);

        expect(sent).toHaveLength(1);
        expect(sent[0]).toBeInstanceOf(PlaceObjectComposer);
        expect(sent[0].compose()).toEqual(['31 6 3 0']);

        // the client-side ghost never survives the drop; the server's copy replaces it
        expect(stage.peek(31, RoomObjectCategoryEnum.Floor)).toBeUndefined();
        expect(stage.emitted.some(entry => entry.name === 'object-placed')).toBe(true);
        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_UNDEFINED);
    });

    it('selects the server copy of a dropped item when it arrives', () => {
        const { stage } = setup();

        roomBuild.beginInsert({
            objectId: 31,
            category: RoomObjectCategoryEnum.Floor,
            typeId: 88,
        });
        roomBuild.previewPlace(tileEvent(6, 3));
        roomBuild.commitPlace(true, false);

        // the server's own object lands under the same id a moment later
        stage.addObject(RoomObjectCategoryEnum.Floor, 31, 'chair');
        stage.events.emit('object-added', {
            objectId: 31,
            category: RoomObjectCategoryEnum.Floor,
        });

        expect(roomSelection.selected?.objectId).toBe(31);

        // and only once: a later add of the same object is not the drop any more
        roomSelection.deselect(stage.asStage());
        stage.events.emit('object-added', {
            objectId: 31,
            category: RoomObjectCategoryEnum.Floor,
        });

        expect(roomSelection.selected).toBeUndefined();
    });

    it('removes the ghost again when the cursor leaves a usable tile', () => {
        const { stage } = setup();

        stage.placement.floorTile = x => x < 5;

        roomBuild.beginInsert({
            objectId: 31,
            category: RoomObjectCategoryEnum.Floor,
            typeId: 88,
        });
        roomBuild.previewPlace(tileEvent(2, 2));

        expect(stage.peek(31, RoomObjectCategoryEnum.Floor)).toBeDefined();

        roomBuild.previewPlace(tileEvent(9, 2));

        expect(stage.peek(31, RoomObjectCategoryEnum.Floor)).toBeUndefined();
        expect(roomBuild.isMoverIconVisible).toBe(true);
        // the gesture survives: the cursor can come back
        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_PLACE);
    });

    it('restores location, facing, alpha and icon when a move is aborted', () => {
        const { stage } = setup();
        const handle = stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair');

        handle.location = new Vector3d(1, 2, 3);
        handle.direction = new Vector3d(180);

        roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor);
        roomBuild.dragTo(tileEvent(8, 8));
        roomBuild.setIconVisible(true);

        expect(handle.location.x).toBe(8);

        roomBuild.cancel();

        expect(handle.location.x).toBe(1);
        expect(handle.location.y).toBe(2);
        expect(handle.location.z).toBe(3);
        expect(handle.direction.x).toBe(180);
        expect(handle.alpha).toBe(1);
        expect(roomBuild.isMoverIconVisible).toBe(false);
        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_UNDEFINED);
        expect(sent).toHaveLength(0);
    });

    it('puts a wall item and its mask back when its drag is aborted', () => {
        const { stage } = setup();
        const handle = stage.addObject(RoomObjectCategoryEnum.Wall, 3, 'poster');

        handle.location = new Vector3d(2, 0, 1);

        roomBuild.beginMove(3, RoomObjectCategoryEnum.Wall);
        roomBuild.cancel();

        expect(handle.location.x).toBe(2);
        // the hole in the wall the item cuts has to come back with it
        expect(
            stage.calls.filter(call => call.kind === 'updateWallItemMask').at(-1)?.args,
        ).toEqual([3, true]);
    });

    it('drops the gesture without touching the object when the server removes it', () => {
        const { stage } = setup();
        const handle = stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair');

        handle.location = new Vector3d(1, 1, 0);

        roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor);
        roomBuild.dragTo(tileEvent(4, 4));

        stage.removeObject(7, RoomObjectCategoryEnum.Floor);

        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_UNDEFINED);
        expect(roomBuild.isMoverIconVisible).toBe(false);
    });

    it('sends a pickup and ends any drag in flight', () => {
        const { stage } = setup();

        stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair');

        roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor);
        roomBuild.requestPickup(7, RoomObjectCategoryEnum.Floor);

        expect(sent).toHaveLength(1);
        expect(sent[0]).toBeInstanceOf(PickupObjectComposer);
        expect(sent[0].compose()).toEqual([2, 7, false]);
        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_UNDEFINED);
    });

    it('rotates only to a facing the renderer accepts', () => {
        const { stage } = setup();
        const handle = stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair');

        handle.location = new Vector3d(3, 4, 0);

        stage.placement.nextDirection = undefined;
        roomBuild.rotate(7, RoomObjectCategoryEnum.Floor, true);

        expect(sent).toHaveLength(0);

        stage.placement.nextDirection = 135;
        roomBuild.rotate(7, RoomObjectCategoryEnum.Floor, true);

        expect(sent).toHaveLength(1);
        expect(sent[0].compose()).toEqual([7, 3, 4, 3]);
    });

    it('keeps owner pickup available when decorating rights are revoked mid-drag', () => {
        const { stage } = setup();
        vi.spyOn(user, 'userId', 'get').mockReturnValue(47);
        stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair', { [OWNER_ID]: 47 });
        expect(roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor)).toBe(true);
        room.setOwner(false);
        roomBuild.commitMove();
        expect(sent).toHaveLength(0);
        expect(roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor)).toBe(false);
        roomBuild.requestPickup(7, RoomObjectCategoryEnum.Floor);
        expect(sent[0].compose()).toEqual([2, 7, false]);
    });

    it('refuses to move an item the player neither owns nor has rights over', () => {
        const { stage } = setup();

        room.setOwner(false);
        stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair', { [OWNER_ID]: 999 });

        expect(roomBuild.canManipulate(7, RoomObjectCategoryEnum.Floor)).toBe(false);
        expect(roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor)).toBe(false);
        expect(roomBuild.operationType).toBe(RoomObjectOperationType.OBJECT_UNDEFINED);
    });

    it('never holds a handle across events', () => {
        const { stage } = setup();

        stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair');

        roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor);
        roomBuild.dragTo(tileEvent(2, 2));
        roomBuild.dragTo(tileEvent(3, 3));
        roomBuild.commitMove();

        // one lookup per event at minimum; a cached handle would flatten this
        expect(stage.lookups.length).toBeGreaterThanOrEqual(4);
    });

    it('leaves no listener, no icon and no half-moved object after dispose', () => {
        const { stage, policy } = setup();
        const handle = stage.addObject(RoomObjectCategoryEnum.Floor, 7, 'chair');

        handle.location = new Vector3d(1, 1, 0);
        handle.direction = new Vector3d(45);

        expect(stage.roomBusListeners).toBeGreaterThan(0);
        expect(stage.pointer.isDragStartBlocked).not.toBe(stage.originalDragStartGate);

        roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor);
        roomBuild.dragTo(tileEvent(6, 6));
        roomBuild.moverIcon = { url: 'blob:icon', width: 32, height: 32 };
        roomBuild.setIconVisible(true);

        policy.dispose();

        expect(stage.roomBusListeners).toBe(0);
        expect(roomBuild.moverIcon).toBeUndefined();
        expect(roomBuild.isMoverIconVisible).toBe(false);
        // the drag is put back, not left floating half-transparent
        expect(handle.location.x).toBe(1);
        expect(handle.direction.x).toBe(45);
        expect(handle.alpha).toBe(1);
        // the picker's drag gate belongs to the engine, not to this room
        expect(stage.pointer.isDragStartBlocked).toBe(stage.originalDragStartGate);
        // and the façade is unhooked, so nothing can drive a dead stage
        expect(roomBuild.beginMove(7, RoomObjectCategoryEnum.Floor)).toBe(false);
    });
});
