import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

/*
 * Not registered: the wire layout of the field(s) named below was never decoded,
 * so this codec cannot read its payload. CONTRIBUTION.md (Reuse, contracts and
 * packets): "No guessed headers, success responses, protocol fallbacks or silent
 * coercion." Confirm the layout against a server/source fixture, read the field,
 * then register it in GetIncomingPackets.
 *
 * Undecoded fields:
 * - code
 */

export type CustomUserNotificationMessageType = {};

export class CustomUserNotificationMessage implements IIncomingPacket<CustomUserNotificationMessageType> {
    public parse(wrapper: IMessageDataWrapper): CustomUserNotificationMessageType {
        const packet: CustomUserNotificationMessageType = {};

        return packet;
    }
}
