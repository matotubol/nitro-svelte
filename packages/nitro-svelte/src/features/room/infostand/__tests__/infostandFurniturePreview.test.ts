import {
    LegacyDataType,
    MapDataType,
    RoomObjectCategoryEnum,
} from '@nitrodevco/nitro-api';
import { describe, expect, it, vi } from 'vitest';
import { InfostandFurniturePreview } from '../infostandFurniturePreview';
import type { RoomFurniInfo } from '../infostandFurnitureInfo';

const info: RoomFurniInfo = {
    name: 'Chair',
    description: '',
    ownerId: 1,
    ownerName: 'Alice',
    typeId: 1,
    objectId: 7,
    type: 'chair',
    category: RoomObjectCategoryEnum.Floor,
    usagePolicy: 2,
    direction: 90,
    state: 1,
    color: 0,
};
const image = { url: 'data:image/png;base64,test', width: 50, height: 70 };

describe('infostand furniture previews', () => {
    it.each([
        { width: 141, height: 80 },
        { width: 80, height: 201 },
    ])('uses authored icon artwork for oversized furniture %o', async size => {
        const render = vi
            .fn()
            .mockResolvedValueOnce({ ...image, ...size })
            .mockResolvedValueOnce(image);
        const previews = new InfostandFurniturePreview(render);
        await expect(previews.get(info)).resolves.toEqual(image);
        expect(render.mock.calls.map(([request]) => request.scale)).toEqual([64, 1]);
        await previews.get({ ...info, objectId: 99 });
        expect(render).toHaveBeenCalledTimes(2);
    });

    it('retains the full-size image at the exact 140 by 200 limit', async () => {
        const full = { ...image, width: 140, height: 200 };
        const render = vi.fn().mockResolvedValue(full);
        await expect(new InfostandFurniturePreview(render).get(info)).resolves.toBe(
            full,
        );
        expect(render).toHaveBeenCalledTimes(1);
    });
    it('shares pending and completed previews across clicks, states, rotation and identical items', async () => {
        const render = vi.fn(() => Promise.resolve(image));
        const previews = new InfostandFurniturePreview(render);
        const first = previews.get(info);
        expect(previews.get({ ...info, objectId: 8, state: 3, direction: 270 })).toBe(
            first,
        );
        await first;
        expect(previews.get(info)).toBe(first);
        expect(render).toHaveBeenCalledTimes(1);
        expect(render.mock.calls[0]).toEqual([
            expect.objectContaining({ state: 0, direction: 180 }),
        ]);
    });

    it('normalizes legacy states without changing live data', () => {
        const render = vi.fn(() => Promise.resolve(image));
        const previews = new InfostandFurniturePreview(render);
        const data = new LegacyDataType();
        data.setString('3');
        const first = previews.get({ ...info, objectData: data });
        data.setString('4');
        expect(previews.get({ ...info, objectData: data })).toBe(first);
        expect(data.getLegacyString()).toBe('4');
    });

    it('preserves custom map appearance while ignoring its animation state', () => {
        const render = vi.fn(() => Promise.resolve(image));
        const previews = new InfostandFurniturePreview(render);
        const data = new MapDataType();
        Object.assign(data.data, { state: '3', image: 'custom-a' });
        const first = previews.get({ ...info, objectData: data });
        data.data.state = '4';
        expect(previews.get({ ...info, objectData: data })).toBe(first);
        expect(data.data.state).toBe('4');
        data.data.image = 'custom-b';
        expect(previews.get({ ...info, objectData: data })).not.toBe(first);
        expect(render).toHaveBeenCalledTimes(2);
    });

    it('retries unavailable images and clears previews on room reset', async () => {
        const render = vi
            .fn()
            .mockResolvedValueOnce(undefined)
            .mockResolvedValueOnce(undefined)
            .mockResolvedValue(image);
        const previews = new InfostandFurniturePreview(render);
        await previews.get(info);
        await expect(previews.get(info)).resolves.toEqual(image);
        previews.clear();
        await previews.get(info);
        expect(render).toHaveBeenCalledTimes(4);
    });
});
