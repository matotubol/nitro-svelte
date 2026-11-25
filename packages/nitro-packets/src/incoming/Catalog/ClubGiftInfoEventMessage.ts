import type {
    ICatalogOffer,
    IIncomingPacket,
    IMessageDataWrapper,
} from '@nitrodevco/nitro-api';
import { CatalogOfferParser } from './Data/CatalogOfferParser';

export type ClubGiftInfoEventMessageType = {
    daysUntilNext: number;
    available: number;
    offers: ICatalogOffer[];
    gifts: {
        offerId: number;
        vip: boolean;
        daysRequired: number;
        selectable: boolean;
    }[];
    daysUsed: number;
    nextClaim: number;
};

export class ClubGiftInfoEventMessage implements IIncomingPacket<ClubGiftInfoEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): ClubGiftInfoEventMessageType {
        const daysUntilNext = wrapper.readInt();
        const available = wrapper.readInt();
        const count = wrapper.readInt();
        if (count < 0) throw new RangeError('Invalid gift offer count');
        const offers: ICatalogOffer[] = [];
        for (let i = 0; i < count; i++) {
            if (!wrapper.bytesAvailable) throw new RangeError('Truncated gift offers');
            offers.push(CatalogOfferParser(wrapper));
        }
        const giftCount = wrapper.readInt();
        if (giftCount !== count) throw new RangeError('Invalid gift selection count');
        const gifts = Array.from({ length: giftCount }, () => ({
            offerId: wrapper.readInt(),
            vip: wrapper.readBoolean(),
            daysRequired: wrapper.readInt(),
            selectable: wrapper.readBoolean(),
        }));
        const daysUsed = wrapper.readInt();
        const nextClaim = wrapper.readInt();
        if (daysUsed < 0 || daysUntilNext < 0 || available < 0 || nextClaim <= 0)
            throw new RangeError('Invalid gift balance');
        return { daysUntilNext, available, offers, gifts, daysUsed, nextClaim };
    }
}
