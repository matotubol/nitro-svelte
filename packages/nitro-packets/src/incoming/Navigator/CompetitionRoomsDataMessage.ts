import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

/*
 * Not registered: the wire layout of the field(s) named below was never decoded,
 * so this codec cannot read its payload. CONTRIBUTION.md (Reuse, contracts and
 * packets): "No guessed headers, success responses, protocol fallbacks or silent
 * coercion." Confirm the layout against a server/source fixture, read the field,
 * then register it in GetIncomingPackets.
 *
 * Undecoded fields:
 * - roomData
 */

export type CompetitionRoomsDataMessageType = {};

export class CompetitionRoomsDataMessage implements IIncomingPacket<CompetitionRoomsDataMessageType> {
    public parse(wrapper: IMessageDataWrapper): CompetitionRoomsDataMessageType {
        const packet: CompetitionRoomsDataMessageType = {};

        return packet;
    }
}
