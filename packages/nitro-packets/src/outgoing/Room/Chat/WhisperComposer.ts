import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WhisperComposerType = {
    recipientName: string;
    text: string;
    styleId: number;
};

// The recipient travels inside the message string: the server splits on the first
// space, so a name and its text are one field on the wire, not two.
export class WhisperComposer implements IOutgoingPacket<WhisperComposerType> {
    public constructor(private params: WhisperComposerType) { }

    public compose(): (number | string | boolean)[] {
        return [
            `${this.params.recipientName} ${this.params.text}`,
            this.params.styleId
        ];
    }
}
