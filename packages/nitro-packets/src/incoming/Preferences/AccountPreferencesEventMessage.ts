import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

/*
 * Not registered: the wire layout of the field(s) named below was never decoded,
 * so this codec cannot read its payload. CONTRIBUTION.md (Reuse, contracts and
 * packets): "No guessed headers, success responses, protocol fallbacks or silent
 * coercion." Confirm the layout against a server/source fixture, read the field,
 * then register it in GetIncomingPackets.
 *
 * Undecoded fields:
 * - uIFlags
 */

export type AccountPreferencesEventMessageType = {
    uIVolume: number;
    furniVolume: number;
    traxVolume: number;
    freeFlowChatDisabled: boolean;
    roomInvitesIgnored: boolean;
    roomCameraFollowDisabled: boolean;
    preferedChatStyle: number;
    wiredMenuButton: boolean;
    wiredInspectButton: boolean;
    playTestMode: boolean;
    variableSyntaxMode: number;
};

export class AccountPreferencesEventMessage implements IIncomingPacket<AccountPreferencesEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): AccountPreferencesEventMessageType {
        const packet: AccountPreferencesEventMessageType = {
            uIVolume: wrapper.readInt(),
            furniVolume: wrapper.readInt(),
            traxVolume: wrapper.readInt(),
            freeFlowChatDisabled: wrapper.readBoolean(),
            roomInvitesIgnored: wrapper.readBoolean(),
            roomCameraFollowDisabled: wrapper.readBoolean(),
            preferedChatStyle: wrapper.readInt(),
            wiredMenuButton: wrapper.readBoolean(),
            wiredInspectButton: wrapper.readBoolean(),
            playTestMode: wrapper.readBoolean(),
            variableSyntaxMode: wrapper.readInt(),
        };

        return packet;
    }
}
