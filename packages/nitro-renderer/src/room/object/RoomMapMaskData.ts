import type { IRoomMapMask } from '@nitrodevco/nitro-api';

export class RoomMapMaskData {
    private readonly _masks: IRoomMapMask[] = [];

    public get masks(): IRoomMapMask[] {
        return this._masks;
    }
}
