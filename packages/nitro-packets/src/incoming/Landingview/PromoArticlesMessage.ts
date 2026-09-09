import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type PromoArticle = {
    id: number;
    title: string;
    bodyText: string;
    buttonText: string;
    linkType: number;
    linkContent: string;
    imageUrl: string;
};

export type PromoArticlesMessageType = { articles: PromoArticle[] };

/** AS3 landingview parser: count, then id/title/body/button/type/link/image. */
export class PromoArticlesMessage implements IIncomingPacket<PromoArticlesMessageType> {
    public parse(wrapper: IMessageDataWrapper): PromoArticlesMessageType {
        const count = wrapper.readInt();
        if (count < 0 || count > 1000) throw new Error('Invalid promo article count');
        const articles: PromoArticle[] = [];
        for (let index = 0; index < count; index++) {
            articles.push({
                id: wrapper.readInt(),
                title: wrapper.readString(),
                bodyText: wrapper.readString(),
                buttonText: wrapper.readString(),
                linkType: wrapper.readInt(),
                linkContent: wrapper.readString(),
                imageUrl: wrapper.readString(),
            });
        }
        return { articles };
    }
}
