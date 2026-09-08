import {
    AvatarFigurePartType,
    AvatarGenderType,
    RoomObjectCategoryEnum,
    RoomObjectVariableEnum,
    RoomObjectWidgetRequestEvent,
    type IFurnitureData,
} from '@nitrodevco/nitro-api';
import {
    BindClothingComposer,
    GetOutgoingPackets,
    OutgoingHeader,
    UpdateFigureDataComposer,
} from '@nitrodevco/nitro-packets';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { figureData } from '#base/runtime/assets/figureData.state.svelte';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { user } from '#base/features/user/user.state.svelte';
import { room } from '#base/features/room/room.state.svelte';
import { avatarEditor } from '#base/features/avatarEditor/avatarEditor.state.svelte';
import {
    FakeRoomStage,
    fakeRoomObject,
} from '#base/features/room/policy/__tests__/FakeRoomStage';
import { flushSync } from 'svelte';
import { mountClothingHandlers } from './clothingRoomHarness.svelte';
import { clothing } from '../clothing.state.svelte';
import { clothingFigure } from '../clothingFigure';

const session = vi.hoisted(() => ({
    phase: 'ready',
    subscribe: vi.fn(() => () => {}),
    send: vi.fn<(packet: { compose(): unknown[] }) => boolean>(() => true),
}));
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: session }));
let stage: FakeRoomStage;
let disposeHandlers: (() => void) | undefined;
beforeEach(() => {
    connectionScope.reset();
    vi.useFakeTimers();
    session.phase = 'ready';
    session.send.mockReset().mockReturnValue(true);
    user.setUserInfo({ ...user.info, userId: 42 });
    user.setFigure('hd-180-1.hr-100-45', 'M');
    figureData.setData({
        setTypes: [
            {
                type: AvatarFigurePartType.Hair,
                paletteId: 1,
                sets: [
                    { id: 4000, gender: AvatarGenderType.Male },
                    { id: 4001, gender: AvatarGenderType.Female },
                ],
            },
        ],
    });
    furniData.floorItems = {
        88: {
            id: 88,
            specialType: 23,
            className: 'clothing_test',
            localizedName: 'Test hair',
            customParams: '4000,4001',
        } as IFurnitureData,
    };
    stage = new FakeRoomStage();
    stage.addObject(RoomObjectCategoryEnum.Floor, 7, {
        model: {
            [RoomObjectVariableEnum.FurnitureOwnerId]: 42,
            [RoomObjectVariableEnum.FurnitureTypeId]: 88,
        },
    });
    room.stage = stage.asStage();
});
afterEach(() => {
    disposeHandlers?.();
    disposeHandlers = undefined;
    // This fixture stage does not implement disposal; release it before scope reset.
    room.stage = undefined;
    connectionScope.reset();
    vi.useRealTimers();
});

describe('purchased clothing', () => {
    it('registers 455 and composes only the room object ID', () => {
        expect(OutgoingHeader.BindClothingComposer).toBe(455);
        expect(GetOutgoingPackets()[455]).toBe(BindClothingComposer);
        expect(new BindClothingComposer({ objectId: 7 }).compose()).toEqual([7]);
    });
    it('routes the actual widget event and unregisters with its handler owner', () => {
        disposeHandlers = mountClothingHandlers();
        flushSync();
        stage.fire(
            'object-widget-request',
            new RoomObjectWidgetRequestEvent(
                RoomObjectWidgetRequestEvent.PURCHASABLE_CLOTHING_CONFIRMATION_DIALOG,
                fakeRoomObject(7, 'clothing_test'),
            ),
        );
        expect(clothing.dialog?.figure).toBe('hd-180-1.hr-4000-45');
        disposeHandlers();
        disposeHandlers = undefined;
        expect(stage.roomBusListeners).toBe(0);
    });
    it('moves its widget subscription to the next room and releases it on exit', () => {
        disposeHandlers = mountClothingHandlers();
        flushSync();
        expect(stage.roomBusListeners).toBe(1);
        const nextStage = new FakeRoomStage();
        room.stage = nextStage.asStage();
        flushSync();
        expect(stage.roomBusListeners).toBe(0);
        expect(nextStage.roomBusListeners).toBe(1);
        room.stage = undefined;
        flushSync();
        expect(nextStage.roomBusListeners).toBe(0);
    });
    it('cancel sends nothing; confirm sends once and waits for the matching snapshot', () => {
        clothing.open(7);
        clothing.close();
        expect(session.send).not.toHaveBeenCalled();
        clothing.open(7);
        clothing.confirm();
        clothing.confirm();
        expect(session.send).toHaveBeenCalledTimes(1);
        expect(session.send.mock.calls[0][0]).toBeInstanceOf(BindClothingComposer);
        clothing.setOwnership([200], ['another_product']);
        expect(session.send).toHaveBeenCalledTimes(1);
        // Removal can precede acknowledgement; the pending request must survive it.
        stage.removeObject(RoomObjectCategoryEnum.Floor, 7);
        clothing.setOwnership([200, 4000, 4001], ['another_product', 'clothing_test']);
        expect(session.send.mock.calls[1][0]).toBeInstanceOf(UpdateFigureDataComposer);
        expect(session.send.mock.calls[1][0].compose()).toEqual([
            'M',
            'hd-180-1.hr-4000-45',
        ]);
        expect(avatarEditor.owned).toEqual([200, 4000, 4001]);
        clothing.setOwnership([4000], ['clothing_test']);
        expect(session.send).toHaveBeenCalledTimes(2);
        expect(avatarEditor.owned).toEqual([4000]);
    });
    it('already bound products equip without binding another item', () => {
        clothing.setOwnership([4000, 4001], ['clothing_test']);
        clothing.open(7);
        expect(clothing.dialog).toBeUndefined();
        expect(session.send.mock.calls[0][0]).toBeInstanceOf(UpdateFigureDataComposer);
    });
    it('does not allow binding another player’s item or an item removed before confirmation', () => {
        stage.addObject(RoomObjectCategoryEnum.Floor, 8, {
            model: {
                [RoomObjectVariableEnum.FurnitureTypeId]: 88,
                [RoomObjectVariableEnum.FurnitureOwnerId]: 99,
            },
        });
        clothing.open(8);
        expect(clothing.dialog).toBeUndefined();
        clothing.open(7);
        stage.removeObject(RoomObjectCategoryEnum.Floor, 7);
        clothing.confirm();
        expect(session.send).not.toHaveBeenCalled();
    });
    it('a late snapshot unlocks clothing without equipping', () => {
        clothing.open(7);
        clothing.confirm();
        vi.advanceTimersByTime(5001);
        clothing.setOwnership([4000], ['clothing_test']);
        expect(clothing.owned).toEqual([4000]);
        expect(session.send).toHaveBeenCalledTimes(1);
    });
    it('preserves an outfit changed while waiting for the server', () => {
        clothing.open(7);
        clothing.confirm();
        user.setFigure('hd-180-1.hr-101-45', 'M');
        clothing.setOwnership([4000], ['clothing_test']);
        expect(session.send).toHaveBeenCalledTimes(1);
    });
    it('room exit clears pending intent but preserves ownership until disconnect', () => {
        clothing.setOwnership([200], ['old']);
        clothing.open(7);
        clothing.confirm();
        room.stage = undefined;
        roomScope.reset();
        expect(clothing.owned).toEqual([200]);
        clothing.setOwnership([4000], ['clothing_test']);
        expect(session.send).toHaveBeenCalledTimes(1);
        connectionScope.reset();
        expect(clothing.owned).toEqual([]);
        expect(clothing.boundFurnitureNames).toEqual([]);
    });
    it('cannot submit after the connection stops being ready', () => {
        clothing.open(7);
        session.phase = 'closed';
        clothing.confirm();
        expect(session.send).not.toHaveBeenCalled();
    });
    it('preserves misc parts, filters gender, and ignores malformed product IDs', () => {
        expect(
            clothingFigure(
                'hd-180-1.hr-100-45.mc-90',
                AvatarGenderType.Female,
                '4000,garbage,4001',
                figureData.data,
            ),
        ).toBe('hd-180-1.hr-4001-45.mc-90');
        expect(
            clothingFigure('hd-180-1', AvatarGenderType.Male, '4001', figureData.data),
        ).toBe('hd-180-1');
    });
});
