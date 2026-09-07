import { LegacyDataType, MapDataType } from '@nitrodevco/nitro-api';
import type { IObjectData } from '@nitrodevco/nitro-api';
import type { SnapshotImage, SnapshotRequest } from '@nitrodevco/nitro-renderer';
import { LruCache } from '#base/lib/LruCache';
import type { RoomFurniInfo } from './infostandFurnitureInfo';

// Copy the stuff data: normalizing a preview must never change the live room model.
const previewData = (data: IObjectData | undefined): IObjectData | undefined => {
    let copy: IObjectData;
    if (data instanceof LegacyDataType) {
        const legacy = new LegacyDataType();
        const value = data.getLegacyString();
        legacy.setString(/^-?\d+$/.test(value) ? '0' : value);
        copy = legacy;
    } else if (data instanceof MapDataType) {
        const map = new MapDataType();
        Object.assign(map.data, data.data, { state: '0' });
        copy = map;
    } else return data;
    copy.flags = data.flags;
    copy.uniqueNumber = data.uniqueNumber;
    copy.uniqueSeries = data.uniqueSeries;
    return copy;
};

export class InfostandFurniturePreview {
    private readonly images = new LruCache<string, Promise<SnapshotImage | undefined>>(
        64,
    );

    constructor(
        private readonly render: (
            request: SnapshotRequest,
        ) => Promise<SnapshotImage | undefined>,
    ) {}

    get(info: RoomFurniInfo): Promise<SnapshotImage | undefined> {
        const request: SnapshotRequest = {
            type: info.type,
            category: info.category,
            value: String(info.color),
            direction: 180,
            scale: 64,
            state: 0,
            objectData: previewData(info.objectData),
            extras: info.extras,
        };
        const key = JSON.stringify(request);
        const cached = this.images.get(key);
        if (cached) return cached;
        // InfoStandWidgetHandler requests the icon visualization for large furni;
        // scaling a room-sized bitmap in CSS loses the authored icon artwork.
        const pending = this.render(request)
            .then(result =>
                !result || result.width > 140 || result.height > 200
                    ? this.render({ ...request, scale: 1 })
                    : result,
            )
            .then(
                result => {
                    if (!result && this.images.get(key) === pending)
                        this.images.delete(key);
                    return result;
                },
                error => {
                    if (this.images.get(key) === pending) this.images.delete(key);
                    throw error;
                },
            );
        this.images.set(key, pending);
        return pending;
    }

    clear(): void {
        this.images.clear();
    }
}
