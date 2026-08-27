import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';

import type { IChatLink } from './IChatLink';

export type ChatBody = {
    objectId: number;
    text: string;
    /** Emotion the server derived from the text; drives the avatar's face. */
    gesture: number;
    styleId: number;
    links: IChatLink[];
    trackingId: number;
};

// Talk, shout and whisper all carry the same body on the wire, so they share a parser.
export const ChatBodyParser = (wrapper: IMessageDataWrapper): ChatBody => {
    const body: ChatBody = {
        objectId: wrapper.readInt(),
        text: wrapper.readString(),
        gesture: wrapper.readInt(),
        styleId: wrapper.readInt(),
        links: [],
        trackingId: 0
    };

    let count = wrapper.readInt();

    while (count > 0) {
        body.links.push({
            text: wrapper.readString(),
            link: wrapper.readString(),
            isExternal: wrapper.readBoolean()
        });

        count--;
    }

    body.trackingId = wrapper.readInt();

    return body;
};
