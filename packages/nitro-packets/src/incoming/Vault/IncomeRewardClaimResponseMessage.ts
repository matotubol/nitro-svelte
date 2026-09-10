import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

/*
 * Not registered: the wire layout of the field(s) named below was never decoded,
 * so this codec cannot read its payload. CONTRIBUTION.md (Reuse, contracts and
 * packets): "No guessed headers, success responses, protocol fallbacks or silent
 * coercion." Confirm the layout against a server/source fixture, read the field,
 * then register it in GetIncomingPackets.
 *
 * Undecoded fields:
 * - rewardCategory
 */

export type IncomeRewardClaimResponseMessageType = {
    result: boolean;
};

export class IncomeRewardClaimResponseMessage implements IIncomingPacket<IncomeRewardClaimResponseMessageType> {
    public parse(wrapper: IMessageDataWrapper): IncomeRewardClaimResponseMessageType {
        const packet: IncomeRewardClaimResponseMessageType = {
            result: wrapper.readBoolean(),
        };

        return packet;
    }
}
