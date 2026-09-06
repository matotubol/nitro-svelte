import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type UserNftWardrobeMessageType = {
    nftAvatars: {
        id: string;
        figure: string;
        gender: string;
        tokenId: string;
        contractKey: string;
    }[];
};

export class UserNftWardrobeMessage implements IIncomingPacket<UserNftWardrobeMessageType> {
    public parse(wrapper: IMessageDataWrapper): UserNftWardrobeMessageType {
        const count = wrapper.readInt();
        if (count < 0 || count > 10000) throw new Error('Invalid NFT wardrobe count');
        const nftAvatars = Array.from({ length: count }, () => ({
            id: wrapper.readString(),
            figure: wrapper.readString(),
            gender: wrapper.readString(),
            tokenId: wrapper.readString(),
            contractKey: wrapper.readString(),
        }));
        return { nftAvatars };
    }
}
