import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { CatalogProductParser } from './Data/CatalogProductParser';

export type ClubGiftSelectedEventMessageType = {
    code: string;
    claimNumber: number;
    granted: boolean;
};

export class ClubGiftSelectedEventMessage implements IIncomingPacket<ClubGiftSelectedEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): ClubGiftSelectedEventMessageType {
        const code = wrapper.readString();
        const count = wrapper.readInt();
        if (count !== 0 && count !== 1) throw new RangeError('Invalid club gift grant');
        if (count === 1) CatalogProductParser(wrapper);
        return { code, claimNumber: wrapper.readInt(), granted: count === 1 };
    }
}
