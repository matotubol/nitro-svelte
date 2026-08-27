import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type ChatComposerType = {
    text: string;
    styleId: number;
    /** Echoed back untouched on ChatMessage; the client uses it to match its own lines. */
    trackingId?: number;
};

export class ChatComposer implements IOutgoingPacket<ChatComposerType> {
    public constructor(private params: ChatComposerType) { }

    public compose(): (number | string | boolean)[] {
        return [
            this.params.text,
            this.params.styleId,
            this.params.trackingId ?? 0
        ];
    }
}
