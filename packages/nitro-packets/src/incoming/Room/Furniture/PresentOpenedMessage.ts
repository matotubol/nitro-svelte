import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

/*
 * Not registered: the wire layout of the field(s) named below was never decoded,
 * so this codec cannot read its payload. CONTRIBUTION.md (Reuse, contracts and
 * packets): "No guessed headers, success responses, protocol fallbacks or silent
 * coercion." Confirm the layout against a server/source fixture, read the field,
 * then register it in GetIncomingPackets.
 *
 * Undecoded fields:
 * - productCode
 * - placedItemType
 */

export type PresentOpenedMessageType = {
    itemType: string;
    classId: number;
    placedItemId: number;
    placedInRoom: boolean;
    petFigureString: string;
};

export class PresentOpenedMessage implements IIncomingPacket<PresentOpenedMessageType> {
    public parse(wrapper: IMessageDataWrapper): PresentOpenedMessageType {
        const packet: PresentOpenedMessageType = {
            itemType: wrapper.readString(),
            classId: wrapper.readInt(),
            placedItemId: wrapper.readInt(),
            placedInRoom: wrapper.readBoolean(),
            petFigureString: wrapper.readString(),
        };

        return packet;
    }
}
