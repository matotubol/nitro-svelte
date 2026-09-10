import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

/*
 * Not registered: the wire layout of the field(s) named below was never decoded,
 * so this codec cannot read its payload. CONTRIBUTION.md (Reuse, contracts and
 * packets): "No guessed headers, success responses, protocol fallbacks or silent
 * coercion." Confirm the layout against a server/source fixture, read the field,
 * then register it in GetIncomingPackets.
 *
 * Undecoded fields:
 * - promotedRooms
 * - data
 * - adRoom
 */

export type OfficialRoomsMessageType = {};

export class OfficialRoomsMessage implements IIncomingPacket<OfficialRoomsMessageType> {
    public parse(wrapper: IMessageDataWrapper): OfficialRoomsMessageType {
        const packet: OfficialRoomsMessageType = {};

        return packet;
    }
}
