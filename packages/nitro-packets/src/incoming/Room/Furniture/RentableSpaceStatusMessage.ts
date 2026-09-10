import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

/*
 * Not registered: the wire layout of the field(s) named below was never decoded,
 * so this codec cannot read its payload. CONTRIBUTION.md (Reuse, contracts and
 * packets): "No guessed headers, success responses, protocol fallbacks or silent
 * coercion." Confirm the layout against a server/source fixture, read the field,
 * then register it in GetIncomingPackets.
 *
 * Undecoded fields:
 * - canRentErrorCode
 */

export type RentableSpaceStatusMessageType = {
    rented: boolean;
    renterId: number;
    renterName: string;
    timeRemaining: number;
    price: number;
};

export class RentableSpaceStatusMessage implements IIncomingPacket<RentableSpaceStatusMessageType> {
    public parse(wrapper: IMessageDataWrapper): RentableSpaceStatusMessageType {
        const packet: RentableSpaceStatusMessageType = {
            rented: wrapper.readBoolean(),
            renterId: wrapper.readInt(),
            renterName: wrapper.readString(),
            timeRemaining: wrapper.readInt(),
            price: wrapper.readInt(),
        };

        return packet;
    }
}
