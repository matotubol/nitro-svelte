import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { ParseUtf8 } from '@nitrodevco/nitro-api';

export type WiredProgramMessageType = {
    programId: number;
    version: number;
    /** The whole document, sent as UTF-8 behind an int count; empty for a program the asker cannot have. */
    documentJson: string;
    /** The node each refusal belongs to; empty for one that belongs to the program itself. */
    refusalNodeKeys: string[];
    refusalMessages: string[];
};

export class WiredProgramMessage implements IIncomingPacket<WiredProgramMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredProgramMessageType {
        const packet: WiredProgramMessageType = {
            programId: wrapper.readInt(),
            version: wrapper.readInt(),
            documentJson: ParseUtf8(wrapper),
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
