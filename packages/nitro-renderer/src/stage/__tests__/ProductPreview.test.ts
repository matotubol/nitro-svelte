import { RoomObjectCategoryEnum, Vector3d } from '@nitrodevco/nitro-api';
import { describe, expect, it, vi } from 'vitest';

import type { PreviewRoomHandle } from '../services/PreviewerService';
import { ProductPreview } from '../services/ProductPreview';
const loader = vi.hoisted(() => ({
    getFurnitureFloorNameForTypeId: (id: number) => `floor_${id}`,
    getFurnitureWallNameForTypeId: (id: number) => `wall_${id}`,
    downloadAssetAsync: vi.fn<() => Promise<boolean>>(),
}));
vi.mock('../../room/GetRoomContentLoader', () => ({
    GetRoomContentLoader: () => loader,
}));
vi.mock('../../avatar/GetAvatarRenderManager', () => ({
    GetAvatarRenderManager: () => ({
        createFigureContainer: (figure: string) => figure,
        downloadAvatarFigureAsync: async () => {},
        downloadAvatarEffectAsync: async () => {},
    }),
}));

function harness() {
    const update = {
        setPlaneVisibility: vi.fn(),
        setPlaneTypes: vi.fn(),
        addUser: vi.fn(),
        removeUser: vi.fn(),
        updateUser: vi.fn(),
        updateUserFigure: vi.fn(),
        updateUserEffect: vi.fn(),
        updateUserPosture: vi.fn(),
        addFloorItem: vi.fn(),
        removeFloorItem: vi.fn(),
        removeWallItem: vi.fn(),
        toggleFloorItemState: vi.fn(),
    };
    let frame: (time: number) => void = () => {};
    const release = vi.fn();
    const object = {
        isReady: true,
        direction: new Vector3d(90),
        location: new Vector3d(2, 2, 0),
        getModelValue: () => [90, 180],
        setModelValue: vi.fn(),
        setDirection: vi.fn(),
        setLocation: vi.fn(),
    };
    const handle = {
        update,
        width: 360,
        height: 240,
        zoom: 1,
        room: { addFurnitureWallByVector: vi.fn() },
        objects: { get: vi.fn(() => object) },
        onBeforeRender: vi.fn(cb => {
            frame = cb;
            return release;
        }),
        setZoom: vi.fn(),
        setCanvasOffset: vi.fn(),
        markDirty: vi.fn(),
        dispose: vi.fn(),
        getObjectBounds: vi.fn(() => ({ x: 0, y: 0, width: 60, height: 90 })),
        getCanvasOffset: () => ({ x: 0, y: 0 }),
    };
    const preview = new ProductPreview(handle as unknown as PreviewRoomHandle);
    return { preview, handle, update, release, frame: (time = 0) => frame(time) };
}

const avatar = {
    kind: 'avatar' as const,
    figure: 'hd-180-1.ch-210-66',
    gender: 'M',
    effectId: 0,
};

describe('product room preview', () => {
    it('anchors the surface window using the AS3 image placement once per viewport', () => {
        const { preview, frame, handle } = harness();
        preview.show({ kind: 'surface', windowClassId: 42 });
        frame();
        expect(handle.setCanvasOffset).toHaveBeenLastCalledWith(136, 94);
        vi.clearAllMocks();
        preview.show({ kind: 'surface', wall: '301', windowClassId: 42 });
        frame();
        expect(handle.setCanvasOffset).not.toHaveBeenCalled();
    });
    it('changes surfaces without rebuilding the window or moving the camera', () => {
        const { preview, handle, update } = harness();
        preview.show({ kind: 'surface', floor: '101', windowClassId: 42 });
        vi.clearAllMocks();
        preview.show({
            kind: 'surface',
            floor: '301',
            wall: '201',
            landscape: '7.12',
            windowClassId: 42,
        });
        expect(update.setPlaneTypes).toHaveBeenCalledWith('301', '201', '7.12');
        expect(update.removeWallItem).not.toHaveBeenCalled();
        expect(handle.room.addFurnitureWallByVector).not.toHaveBeenCalled();
        expect(handle.setCanvasOffset).not.toHaveBeenCalled();
        expect(handle.setZoom).not.toHaveBeenCalled();
    });
    it('replays owned furniture state and extras without cycling the saved state', () => {
        const { preview, update, frame, handle } = harness();
        const data = { state: 2 } as import('@nitrodevco/nitro-api').IObjectData;
        preview.show({
            kind: 'floor',
            classId: 3,
            extraParam: '',
            objectData: data,
            extra: 7,
            automaticStateChange: false,
            roomStyle: {
                floor: '101',
                wall: '201',
                landscape: '1.1',
                wallsVisible: false,
            },
        });
        expect(update.addFloorItem.mock.lastCall?.slice(5, 8)).toEqual([2, data, 7]);
        expect(handle.objects.get().setModelValue).toHaveBeenCalledWith(
            'furniture_extras',
            '7',
        );
        expect(update.setPlaneVisibility).toHaveBeenLastCalledWith(false, true);
        frame(100);
        frame(5000);
        expect(update.toggleFloorItemState).not.toHaveBeenCalled();
    });
    it('keeps the current subject until assets are ready and ignores stale downloads', async () => {
        const { preview, update } = harness();
        preview.show(avatar);
        vi.clearAllMocks();
        let finish!: (ready: boolean) => void;
        loader.downloadAssetAsync.mockReturnValueOnce(
            new Promise(resolve => {
                finish = resolve;
            }),
        );
        const pending = preview.select({ kind: 'floor', classId: 1, extraParam: '' });
        expect(update.removeUser).not.toHaveBeenCalled();
        expect(update.addFloorItem).not.toHaveBeenCalled();
        await preview.select({ ...avatar, effectId: 2 });
        finish(true);
        await pending;
        expect(update.addFloorItem).not.toHaveBeenCalled();
        loader.downloadAssetAsync.mockResolvedValueOnce(true);
        await preview.select({ kind: 'floor', classId: 2, extraParam: '' });
        expect(update.addFloorItem).toHaveBeenCalledOnce();
    });

    it('never installs downloaded content after disposal', async () => {
        const { preview, update } = harness();
        let finish!: (ready: boolean) => void;
        loader.downloadAssetAsync.mockReturnValueOnce(
            new Promise(resolve => {
                finish = resolve;
            }),
        );
        const pending = preview.select({ kind: 'floor', classId: 1, extraParam: '' });
        preview.dispose();
        finish(true);
        await pending;
        expect(update.addFloorItem).not.toHaveBeenCalled();
    });
    it('updates outfits and effects on one live avatar without resetting the camera or room', () => {
        const { preview, update, handle } = harness();
        preview.show(avatar);
        vi.clearAllMocks();
        preview.show({ ...avatar, figure: 'hd-180-1.ch-255-66', effectId: 1 });
        expect(update.updateUserFigure).toHaveBeenCalledWith(
            1,
            'hd-180-1.ch-255-66',
            'M',
        );
        expect(update.updateUserEffect).toHaveBeenCalledWith(1, 1);
        expect(update.addUser).not.toHaveBeenCalled();
        expect(update.removeUser).not.toHaveBeenCalled();
        expect(update.setPlaneTypes).not.toHaveBeenCalled();
        expect(handle.setCanvasOffset).not.toHaveBeenCalled();
        expect(handle.setZoom).not.toHaveBeenCalled();
    });

    it('anchors avatar animation independently of changing clothing bounds', () => {
        const { preview, frame, handle } = harness();
        preview.show(avatar);
        preview.setZoomed(true);
        frame(100);
        frame(200);
        expect(handle.getObjectBounds).not.toHaveBeenCalled();
        expect(handle.setCanvasOffset).toHaveBeenLastCalledWith(0, 80);
    });

    it('keeps the room visible and only fits furniture once after assets are ready', () => {
        const { preview, frame, handle, update } = harness();
        expect(update.setPlaneVisibility).toHaveBeenCalledWith(true, true);
        preview.show({ kind: 'floor', classId: 1, extraParam: '' });
        frame(100);
        frame(200);
        frame(3000);
        expect(handle.getObjectBounds).toHaveBeenCalledTimes(1);
        expect(update.toggleFloorItemState).toHaveBeenCalledWith(1);
    });

    it('walks in place and rotates lying avatars between valid directions', () => {
        const { preview, update } = harness();
        preview.show(avatar);
        preview.setAction('mv');
        expect(update.updateUserPosture).toHaveBeenLastCalledWith(1, 'mv');
        preview.setAction('lay');
        preview.rotate(true);
        expect(update.updateUser.mock.lastCall?.[5].x).toBe(0);
        preview.rotate(true);
        expect(update.updateUser.mock.lastCall?.[5].x).toBe(90);
    });

    it('removes the old subject when switching kind and releases its owned frame hook', () => {
        const { preview, update, handle, release } = harness();
        preview.show(avatar);
        preview.show({ kind: 'wall', classId: 2, extraParam: 'data' });
        expect(update.removeUser).toHaveBeenCalledTimes(2);
        expect(handle.room.addFurnitureWallByVector).toHaveBeenCalled();
        preview.rotate(true);
        expect(handle.objects.get).toHaveBeenCalledWith(RoomObjectCategoryEnum.Wall, 1);
        preview.dispose();
        expect(release).toHaveBeenCalledOnce();
        expect(handle.dispose).toHaveBeenCalledOnce();
    });
});
