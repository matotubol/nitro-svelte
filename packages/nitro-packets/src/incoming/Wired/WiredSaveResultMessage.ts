import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { WiredSaveResult } from '@nitrodevco/nitro-api';

export type WiredSaveResultMessageType = {
    programId: number;
    /** The row's version now, whatever the outcome — the one to quote next. */
    version: number;
    result: WiredSaveResult;
    refusalNodeKeys: string[];
    refusalMessages: string[];
};

export class WiredSaveResultMessage implements IIncomingPacket<WiredSaveResultMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredSaveResultMessageType {
        const packet: WiredSaveResultMessageType = {
            programId: wrapper.readInt(),
            version: wrapper.readInt(),
            result: wrapper.readInt(),
            refusalNodeKeys: [],
            refusalMessages: [],
        };

        let keyCount = wrapper.readInt();

        while (keyCount > 0) {
            packet.refusalNodeKeys.push(wrapper.readString());

            keyCount--;
        }

        let messageCount = wrapper.readInt();

        while (messageCount > 0) {
            packet.refusalMessages.push(wrapper.readString());

            messageCount--;
        }

        return packet;
    }
}
