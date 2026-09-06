import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type UserNftWardrobeSelectionMessageType = {
    currentTokenId: string;
    fallbackFigure: string;
    fallbackGender: string;
};

export class UserNftWardrobeSelectionMessage implements IIncomingPacket<UserNftWardrobeSelectionMessageType> {
    public parse(wrapper: IMessageDataWrapper): UserNftWardrobeSelectionMessageType {
        return {
            currentTokenId: wrapper.readString(),
            fallbackFigure: wrapper.readString(),
            fallbackGender: wrapper.readString(),
        };
    }
}
