import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type UserNftChatStylesMessageType = {
    chatStyleIds: number[];
};

/**
 * Which NFT bubble styles the player owns - ids only. The art is expected to already be
 * on the client, which is why no name or url travels with them.
 */
export class UserNftChatStylesMessage implements IIncomingPacket<UserNftChatStylesMessageType> {
    public parse(wrapper: IMessageDataWrapper): UserNftChatStylesMessageType {
        const packet: UserNftChatStylesMessageType = {
            chatStyleIds: []
        };

        let count = wrapper.readInt();

        while (count > 0) {
            packet.chatStyleIds.push(wrapper.readInt());

            count--;
        }

        return packet;
    }
}
