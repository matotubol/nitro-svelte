import type { IRoomObjectController, IVector3D } from '@nitrodevco/nitro-api';
import {
    LegacyDataType,
    RoomObjectCategoryEnum,
    RoomObjectVariableEnum,
    Vector3d,
    WiredEasing,
} from '@nitrodevco/nitro-api';
import { describe, expect, it, vi } from 'vitest';

import {
    ObjectAvatarEffectUpdateMessage,
    ObjectAvatarFigureUpdateMessage,
    ObjectAvatarOwnMessage,
    ObjectAvatarPetGestureUpdateMessage,
    ObjectAvatarSignUpdateMessage,
    ObjectAvatarUpdateMessage,
    ObjectDataUpdateMessage,
    ObjectHeightUpdateMessage,
    ObjectItemDataUpdateMessage,
    ObjectMoveUpdateMessage,
    RoomObjectUpdateMessage,
} from '../../room/messages';
import { FrameDriver } from '../frame/FrameDriver';
import { GpuService } from '../gpu/GpuService';
import { RoomStage } from '../room/RoomStage';
import { RoomUpdateFacade } from '../room/RoomUpdateFacade';

// no GPU, no ticker: driver is never started, verbs run synchronously
const makeStage = (): RoomStage => {
    const gpu = new GpuService();
    const driver = new FrameDriver(gpu, () => {}, 32);

    return new RoomStage(1, { gpu, driver, unregister: () => {} });
};

// captures every DTO the verbs push into the object's logic
const makeFakeObject = () => {
    const messages: unknown[] = [];
    const model = new Map<string, unknown>();

    const object = {
        id: 5,
        instanceId: 5,
        type: 'test',
        isReady: true,
        logic: { processUpdateMessage: (message: unknown) => messages.push(message) },
        model: {
            getValue: (key: string) => model.get(key) as never,
            setValue: (key: string, value: unknown) => model.set(key, value),
        },
        getLocation: () => new Vector3d(1, 2, 0),
        getDirection: () => new Vector3d(90, 0, 0),
        getState: () => 0,
        processUpdateMessage: (message: unknown) => messages.push(message),
    } as unknown as IRoomObjectController;

    return { object, messages, model };
};

const withFakeObject = (stage: RoomStage) => {
    const fake = makeFakeObject();

    (stage as unknown as { getObject: () => IRoomObjectController }).getObject = () =>
        fake.object;

    return fake;
};

describe('RoomUpdateFacade verb DTOs', () => {
    it('keeps the supplied world type with its room instance', () => {
        const stage = makeStage();
        const other = makeStage();

        try {
            stage.update.setWorldType('model_a');
            other.update.setWorldType('model_b');

            expect(stage.worldType).toBe('model_a');
            expect(other.worldType).toBe('model_b');
            stage.update.setWorldType('model_c');
            expect(stage.worldType).toBe('model_c');
            expect(other.worldType).toBe('model_b');
        } finally {
            stage.dispose();
            other.dispose();
        }
    });

    it('updateFloorItem sends location/direction then data update', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);
        const location = new Vector3d(3, 4, 0.5);
        const direction = new Vector3d(90, 0, 0);
        const data = new LegacyDataType();

        expect(stage.update.updateFloorItem(5, location, direction, 2, data, 7)).toBe(
            true,
        );

        expect(messages).toHaveLength(2);

        const move = messages[0] as RoomObjectUpdateMessage;
        const update = messages[1] as ObjectDataUpdateMessage;

        expect(move).toBeInstanceOf(RoomObjectUpdateMessage);
        expect(move.location).toBe(location);
        expect(move.direction).toBe(direction);
        expect(update).toBeInstanceOf(ObjectDataUpdateMessage);
        expect(update.state).toBe(2);
        expect(update.data).toBe(data);
        expect(update.extra).toBe(7);
    });

    it('updateFloorItemValue wraps the value in a fresh LegacyDataType', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        stage.update.updateFloorItemValue(5, 4);

        const update = messages[1] as ObjectDataUpdateMessage;

        expect(update.state).toBe(4);
        expect(update.data).toBeInstanceOf(LegacyDataType);
    });

    it('slideFloorItem emits one ObjectMoveUpdateMessage slide', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);
        const source = new Vector3d(1, 1, 0);
        const target = new Vector3d(2, 1, 0);

        expect(stage.update.slideFloorItem(5, source, target)).toBe(true);

        const move = messages[0] as ObjectMoveUpdateMessage;

        expect(move).toBeInstanceOf(ObjectMoveUpdateMessage);
        expect(move.location).toBe(source);
        expect(move.targetLocation).toBe(target);
        expect(move.isSlide).toBe(true);
    });

    it('wiredMoveFloorItem rounds locations and forwards the animation time', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);
        const direction = new Vector3d(180, 0, 0);

        vi.spyOn(stage, 'roundSlideLocation').mockImplementation(
            (v: IVector3D) => new Vector3d(v.x, v.y, v.z + 0.125),
        );

        stage.update.wiredMoveFloorItem(
            5,
            new Vector3d(1, 1, 0),
            new Vector3d(2, 2, 0),
            direction,
            350,
            WiredEasing.Bounce,
        );

        const move = messages[0] as ObjectMoveUpdateMessage;

        expect(move.location?.z).toBe(0.125);
        expect(move.targetLocation?.z).toBe(0.125);
        expect(move.direction).toBe(direction);
        expect(move.animationTime).toBe(350);
        expect(move.easing).toBe(WiredEasing.Bounce);
    });

    it('updateWallItemState wraps the wire string in LegacyDataType', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(stage.update.updateWallItemState(5, 1, ':w=1,2 l=3,4 l')).toBe(true);

        const update = messages[0] as ObjectDataUpdateMessage;

        expect(update).toBeInstanceOf(ObjectDataUpdateMessage);
        expect(update.state).toBe(1);
        expect(update.data).toBeInstanceOf(LegacyDataType);
    });

    it('updateWallItemData sends ObjectItemDataUpdateMessage', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(stage.update.updateWallItemData(5, 'hello')).toBe(true);

        const update = messages[0] as ObjectItemDataUpdateMessage;

        expect(update).toBeInstanceOf(ObjectItemDataUpdateMessage);
        expect(update.data).toBe('hello');
    });

    it('updateFloorItemHeight sends ObjectHeightUpdateMessage', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(stage.update.updateFloorItemHeight(5, 1.5)).toBe(true);

        const update = messages[0] as ObjectHeightUpdateMessage;

        expect(update).toBeInstanceOf(ObjectHeightUpdateMessage);
        expect(update.height).toBe(1.5);
    });

    it('updateUserDirection converts wire rotations to degrees', () => {
        const stage = makeStage();
        const captured: { direction?: IVector3D; head?: number } = {};

        vi.spyOn(stage, 'updateRoomObjectUserDirection').mockImplementation(
            (_id, direction, head) => {
                captured.direction = direction;
                captured.head = head;

                return true;
            },
        );

        stage.update.updateUserDirection(5, 11, 3);

        // 11 % 8 * 45 = 135, 3 % 8 * 45 = 135
        expect(captured.direction?.x).toBe(135);
        expect(captured.head).toBe(135);
    });

    it('wiredMoveWallItem keeps the legacy direction quirk (isDirectionRight -> "l")', () => {
        const stage = makeStage();
        const resolved: string[] = [];

        vi.spyOn(stage, 'resolveWallGridLocation').mockImplementation(
            (_x, _y, _ox, _oy, direction) => {
                resolved.push(direction);

                return new Vector3d(1, 1, 1);
            },
        );
        vi.spyOn(stage, 'roundSlideLocation').mockImplementation(v => v);

        const slide = vi.spyOn(stage, 'slideObject').mockReturnValue(true);

        stage.update.wiredMoveWallItem(5, 1, 1, 0, 0, 2, 2, 0, 0, true, 250);

        expect(resolved).toEqual(['l', 'l']);
        expect(slide).toHaveBeenCalledWith(
            5,
            RoomObjectCategoryEnum.Wall,
            expect.anything(),
            expect.anything(),
            undefined,
            250,
            WiredEasing.Linear,
        );
    });

    it('updateUserFigure carries gender, subtype and riding flag', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(
            stage.update.updateUserFigure(
                5,
                'hd-180-1.ch-210-66',
                'M',
                'monsterplant',
                true,
            ),
        ).toBe(true);

        const update = messages[0] as ObjectAvatarFigureUpdateMessage;

        expect(update).toBeInstanceOf(ObjectAvatarFigureUpdateMessage);
        expect(update.figure).toBe('hd-180-1.ch-210-66');
        expect(update.gender).toBe('M');
        expect(update.subType).toBe('monsterplant');
        expect(update.isRiding).toBe(true);
    });

    it('updateUserEffect forwards the delay milliseconds', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(stage.update.updateUserEffect(5, 140, 750)).toBe(true);

        const update = messages[0] as ObjectAvatarEffectUpdateMessage;

        expect(update).toBeInstanceOf(ObjectAvatarEffectUpdateMessage);
        expect(update.effect).toBe(140);
        expect(update.delayMilliseconds).toBe(750);
    });

    it('updateUserAction maps FigureSign to ObjectAvatarSignUpdateMessage', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(
            stage.update.updateUserAction(5, RoomObjectVariableEnum.FigureSign, 11),
        ).toBe(true);

        const update = messages[0] as ObjectAvatarSignUpdateMessage;

        expect(update).toBeInstanceOf(ObjectAvatarSignUpdateMessage);
        expect(update.signType).toBe(11);
    });

    it('updateUserAction rejects unmapped model keys', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(
            stage.update.updateUserAction(5, RoomObjectVariableEnum.FurnitureColor, 1),
        ).toBe(false);
        expect(messages).toHaveLength(0);
    });

    it('updateUserPetGesture sends the raw gesture string', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(stage.update.updateUserPetGesture(5, 'sml')).toBe(true);

        const update = messages[0] as ObjectAvatarPetGestureUpdateMessage;

        expect(update).toBeInstanceOf(ObjectAvatarPetGestureUpdateMessage);
        expect(update.gesture).toBe('sml');
    });

    it('updateUserOwn flags the own avatar', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);

        expect(stage.update.updateUserOwn(5)).toBe(true);
        expect(messages[0]).toBeInstanceOf(ObjectAvatarOwnMessage);
    });

    it('updateUser carries move target, stand-up flag and baseY', () => {
        const stage = makeStage();
        const { messages } = withFakeObject(stage);
        const location = new Vector3d(3, 4, 1.5);
        const target = new Vector3d(4, 4, 1.5);
        const direction = new Vector3d(90, 0, 0);

        expect(
            stage.update.updateUser(5, location, target, true, 0.5, direction, 135),
        ).toBe(true);

        const update = messages[0] as ObjectAvatarUpdateMessage;

        expect(update).toBeInstanceOf(ObjectAvatarUpdateMessage);
        // locations pass through fixedUserLocation, which re-wraps them
        expect(update.location).toStrictEqual(location);
        expect(update.targetLocation).toStrictEqual(target);
        expect(update.canStandUp).toBe(true);
        expect(update.baseY).toBe(0.5);
        expect(update.headDirection).toBe(135);
    });

    // legacy RoomEngine.fixedUserLocation: standing on the bare floor beside a tile
    // exactly one level higher lifts the unit by the half-step, on source and target
    it('updateUser applies the stair half-step from the model + stacking heights', () => {
        const stage = makeStage();

        stage.parseFloorPlan(
            ['xxxxxxx', 'x00000x', 'x00000x', 'x00001x', 'xxxxxxx'].join('\r'),
            -1,
        );

        // stacking shorts: 1/256 tile units, negative = not a room tile
        const shorts: number[] = [];

        for (let y = 0; y < 5; y++) {
            for (let x = 0; x < 7; x++) {
                const row = ['xxxxxxx', 'x00000x', 'x00000x', 'x00001x', 'xxxxxxx'][y];
                const char = row[x];

                shorts.push(char === 'x' ? -1 : parseInt(char, 36) * 0x0100);
            }
        }

        stage.update.setStackingHeightMap(7, 5, shorts);

        const { messages } = withFakeObject(stage);

        // (4,3) neighbors the height-1 tile at (5,3); (1,1) does not
        const direction = new Vector3d(90, 0, 0);

        stage.update.updateUser(
            5,
            new Vector3d(4, 3, 0),
            new Vector3d(1, 1, 0),
            false,
            0,
            direction,
            135,
        );

        const lifted = messages[0] as ObjectAvatarUpdateMessage;

        expect(lifted.location!.z).toBe(0.5);
        expect(lifted.targetLocation!.z).toBe(0);

        // furniture on the tile (stack height above the model tile) suppresses the lift
        stage.update.updateStackingHeights([{ x: 4, y: 3, height: 1.5 * 0x0100 }]);
        stage.update.updateUser(
            5,
            new Vector3d(4, 3, 0),
            undefined,
            false,
            0,
            direction,
            135,
        );

        const onFurni = messages[1] as ObjectAvatarUpdateMessage;

        expect(onFurni.location!.z).toBe(0);
    });

    it('addFloorItem routes by type name when present, else by type id', () => {
        const stage = makeStage();
        const byName = vi
            .spyOn(stage, 'addFurnitureFloorByTypeName')
            .mockReturnValue(true);
        const byId = vi.spyOn(stage, 'addFurnitureFloorByTypeId').mockReturnValue(true);
        const facade = new RoomUpdateFacade(stage);
        const location = new Vector3d(1, 1, 0);
        const direction = new Vector3d(0, 0, 0);

        facade.addFloorItem(
            9,
            13,
            'shelves_norja',
            location,
            direction,
            0,
            undefined,
            NaN,
            -1,
            0,
            1,
            'owner',
            0,
        );

        expect(byName).toHaveBeenCalledTimes(1);
        expect(byId).not.toHaveBeenCalled();

        facade.addFloorItem(
            9,
            13,
            undefined,
            location,
            direction,
            0,
            undefined,
            NaN,
            -1,
            0,
            1,
            'owner',
            0,
        );

        expect(byId).toHaveBeenCalledTimes(1);
    });
});

// room entry order is FloorHeightMap then RoomVisualizationSettings, so the
// thickness verb always arrives just after the planes were built. It used to
// rebuild them every single time, destroying leases pixi still had bound.
describe('setPlaneThickness against the initial build', () => {
    const MODEL = ['xxxxxx', 'x00000', 'x00000', 'x00000', 'xxxxxx'].join('\r');

    const planesOf = (stage: RoomStage) =>
        (stage as unknown as { _planes: unknown[] })._planes;

    it('leaves the planes alone when the room reports the default thickness', () => {
        const stage = makeStage();

        stage.parseFloorPlan(MODEL, -1);

        const built = [...planesOf(stage)];

        expect(built.length).toBeGreaterThan(0);

        // wire value 0 -> 2^0; the build already used exactly this
        new RoomUpdateFacade(stage).setPlaneThickness(1, 1);

        expect(planesOf(stage)).toEqual(built);
    });

    it('still rebuilds for a thickness the planes were not built with', () => {
        const stage = makeStage();

        stage.parseFloorPlan(MODEL, -1);

        const built = [...planesOf(stage)];

        new RoomUpdateFacade(stage).setPlaneThickness(2, 1);

        expect(planesOf(stage)).not.toEqual(built);
    });
});
