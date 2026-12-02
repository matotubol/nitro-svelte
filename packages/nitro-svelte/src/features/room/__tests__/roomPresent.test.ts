import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    MapDataType,
    RoomObjectCategoryEnum,
    RoomObjectVariableEnum,
    RoomObjectWidgetRequestEvent,
} from '@nitrodevco/nitro-api';
import {
    GetIncomingPackets,
    GetOutgoingPackets,
    PresentOpenComposer,
    PresentOpenedMessage,
} from '@nitrodevco/nitro-packets';
import { afterEach, expect, it, vi } from 'vitest';
import * as owned from '#base/features/inventory/api';
import { catalogNavigation } from '#base/features/catalog/api';
import { roomBuild } from '../roomBuild.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { user } from '#base/features/user/api';
import { room } from '../room.state.svelte';
import { roomPresent } from '../roomPresent.state.svelte';
import { RoomPolicy } from '../policy/RoomPolicy';
import { roomUsePolicy } from '../policy/roomUse.policy';
import { FakeRoomStage, fakeRoomObject } from '../policy/__tests__/FakeRoomStage';
import * as info from '../infostand/infostandFurnitureInfo';

const floor = RoomObjectCategoryEnum.Floor;
const reply = {
    itemType: 's',
    classId: 267,
    productCode: 'sofa',
    placedItemId: 0,
    placedItemType: 's',
    placedInRoom: false,
    petFigureString: '',
};

afterEach(() => {
    roomPresent.reset();
    room.stage = undefined;
    room.phase = 'idle';
    vi.restoreAllMocks();
    vi.useRealTimers();
});

it('registers the Habbo room open frame and consumes all seven opened fields', () => {
    expect(GetOutgoingPackets()[2358]).toBe(PresentOpenComposer);
    expect(new PresentOpenComposer({ objectId: 300 }).compose()).toEqual([300]);
    expect(GetIncomingPackets()[3064]).toBe(PresentOpenedMessage);
    const bytes = new BinaryWriter()
        .writeString('s', true)
        .writeInt(267)
        .writeString('sofa', true)
        .writeInt(0)
        .writeString('s', true)
        .writeByte(0)
        .writeString('', true)
        .getBuffer();
    const parse = (buffer: typeof bytes) => {
        const wrapper = new EvaWireDataWrapper(3064, new BinaryReader(buffer));
        const prize = new PresentOpenedMessage().parse(wrapper);
        expect(wrapper.bytesAvailable).toBe(false);
        return prize;
    };
    expect(parse(bytes)).toEqual(reply);
    expect(() => parse(bytes.slice(0, -2))).toThrow();
});

function setup() {
    vi.useFakeTimers();
    const stage = new FakeRoomStage().setCategory('present_wrap', floor);
    stage.addObject(floor, 300);
    const update = {
        updateFloorItem: vi.fn(),
        removeFloorItem: vi.fn((id: number) => stage.removeObject(floor, id)),
    };
    Object.assign(stage, { update });
    room.stage = stage.asStage();
    room.phase = 'ready';
    const send = vi.spyOn(socket, 'send').mockImplementation(() => undefined);
    vi.spyOn(user, 'userId', 'get').mockReturnValue(9);
    const objectData = new MapDataType();
    Object.assign(objectData.data, {
        catalogGift: '1',
        message: 'A little surprise',
        sender: '',
        figure: '',
        wrapping: '4009',
    });
    const gift: info.RoomFurniInfo = {
        name: 'Gift',
        description: '',
        ownerId: 9,
        ownerName: 'Ada',
        typeId: 3372,
        objectId: 300,
        type: 'present_wrap',
        category: floor,
        usagePolicy: 0,
        direction: 0,
        state: 0,
        color: 3,
        extras: 4009,
        objectData,
    };
    vi.spyOn(info, 'readFurniInfo').mockImplementation(() =>
        stage.objects.get(floor, 300) ? gift : undefined,
    );
    const policy = new RoomPolicy(stage.asStage(), [roomUsePolicy], {
        frames: stage.asFrameEmitter(),
        canvas: stage.canvas,
    });
    const inspect = () =>
        stage.fire(
            'object-widget-request',
            new RoomObjectWidgetRequestEvent(
                RoomObjectWidgetRequestEvent.PRESENT,
                fakeRoomObject(300, 'present_wrap'),
            ),
        );
    return { stage, update, inspect, send, gift, policy };
}

it.each([true, false])(
    'keeps the gift sealed on close and reveals it after both the grant and the animation (grant first %s)',
    grantFirst => {
        const { stage, update, inspect, send, policy, gift } = setup();
        inspect();
        expect(roomPresent.card).toMatchObject({
            message: 'A little surprise',
            sender: '',
        });
        roomPresent.close();
        expect(stage.objects.get(floor, 300)).toBeDefined();
        expect(send).not.toHaveBeenCalled();
        inspect();
        roomPresent.confirm();
        roomPresent.confirm();
        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0].compose()).toEqual([300]);
        if (grantFirst) roomPresent.opened(reply);
        expect(roomPresent.animateRemoval(stage.asStage(), 300, 2000)).toBe(true);
        expect(update.updateFloorItem).toHaveBeenCalledWith(
            300,
            undefined,
            undefined,
            1,
            gift.objectData,
            4009,
        );
        vi.advanceTimersByTime(1999);
        expect(update.removeFloorItem).not.toHaveBeenCalled();
        expect(roomPresent.prize).toBeUndefined();
        vi.advanceTimersByTime(1);
        if (!grantFirst) roomPresent.opened(reply);
        expect(roomPresent.prize).toEqual(reply);
        expect(update.removeFloorItem).toHaveBeenCalledTimes(1);
        policy.dispose();
    },
);

it('rechecks ownership, allows retry after refusal and drops replies after leaving', () => {
    const { inspect, send, gift, policy } = setup();
    inspect();
    gift.ownerId = 12;
    roomPresent.confirm();
    expect(send).not.toHaveBeenCalled();
    gift.ownerId = 9;
    inspect();
    roomPresent.confirm();
    roomPresent.failed(300);
    inspect();
    expect(roomPresent.card?.objectId).toBe(300);
    roomPresent.confirm();
    expect(send).toHaveBeenCalledTimes(2);
    roomPresent.reset();
    roomPresent.opened(reply);
    expect(roomPresent.prize).toBeUndefined();
    policy.dispose();
});

it('keeps an inventory reward without a packet and passes exactly its awarded id to placement', () => {
    const { send, policy } = setup();
    const awarded = { ...reply, placedItemId: 912 };
    roomPresent.prize = awarded;
    roomPresent.keepInInventory();
    expect(roomPresent.prize).toBeUndefined();
    expect(send).not.toHaveBeenCalled();
    roomPresent.prize = awarded;
    const available = vi.spyOn(owned, 'canPlaceOwnedFurniture').mockReturnValue(false);
    const place = vi.spyOn(owned, 'placeOwnedFurniture').mockReturnValue(true);
    roomPresent.placePrize();
    expect(place).not.toHaveBeenCalled();
    expect(roomPresent.prize).toEqual(awarded);
    available.mockReturnValue(true);
    roomPresent.placePrize();
    expect(place).toHaveBeenCalledWith(912);
    expect(roomPresent.prize).toBeUndefined();
    policy.dispose();
});

it('offers pickup when the server placed the reward, and survives someone picking it up first', () => {
    const { stage, policy } = setup();
    const placed = { ...reply, placedItemId: 912, placedInRoom: true };
    roomPresent.prize = placed;
    stage.addObject(floor, 912, {
        model: { [RoomObjectVariableEnum.FurnitureOwnerId]: 9 },
    });
    const pickup = vi.spyOn(roomBuild, 'pickUp').mockImplementation(() => undefined);
    roomPresent.keepInInventory();
    expect(pickup).toHaveBeenCalledWith(912, floor);
    roomPresent.prize = placed;
    stage.fire('object-removed', { objectId: 912, category: floor });
    expect(roomPresent.prize?.placedInRoom).toBe(false);
    roomPresent.keepInInventory();
    expect(pickup).toHaveBeenCalledTimes(1);
    policy.dispose();
});

it('carries the signed sender through the reveal and into a return-gift draft', () => {
    const { gift, inspect, stage, policy } = setup();
    if (!(gift.objectData instanceof MapDataType)) throw new Error('Expected gift tag');
    gift.objectData.data.sender = 'Ada';
    inspect();
    roomPresent.confirm();
    stage.removeObject(floor, 300);
    roomPresent.opened(reply);
    expect(roomPresent.sender?.name).toBe('Ada');
    roomPresent.returnGift();
    expect(catalogNavigation.request).toEqual({
        kind: 'pageName',
        pageName: 'gift_shop',
    });
    expect(catalogNavigation.takeReturnRecipient()).toBe('Ada');
    expect(catalogNavigation.takeReturnRecipient()).toBeUndefined();
    policy.dispose();
});
