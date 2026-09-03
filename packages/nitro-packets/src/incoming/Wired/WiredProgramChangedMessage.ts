import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

/** Somebody saved a program in this room; every open editor hears it. */
export type WiredProgramChangedMessageType = {
    programId: number;
    version: number;
    /** Who saved it, so an editor recognises its own save by identity rather than by name. */
    byPlayerId: number;
    byName: string;
};

export class WiredProgramChangedMessage implements IIncomingPacket<WiredProgramChangedMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredProgramChangedMessageType {
        return {
            programId: wrapper.readInt(),
            version: wrapper.readInt(),
            byPlayerId: wrapper.readInt(),
            byName: wrapper.readString(),
        };
    }
}
