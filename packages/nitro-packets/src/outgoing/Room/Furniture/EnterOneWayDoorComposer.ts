import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type EnterOneWayDoorComposerType = {
    objectId: number;
};

export class EnterOneWayDoorComposer implements IOutgoingPacket<EnterOneWayDoorComposerType> {
    public constructor(private params: EnterOneWayDoorComposerType) { }

    public compose(): (number | string | boolean)[] {
        return [this.params.objectId];
    }
}
