import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export class BlockListInitComposer implements IOutgoingPacket<object> {
    public compose(): number[] {
        return [];
    }
}
