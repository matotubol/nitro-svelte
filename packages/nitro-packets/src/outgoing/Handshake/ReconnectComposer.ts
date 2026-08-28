import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type ReconnectComposerType = {
    token: string;
};

/** Redeems a reconnect token in place of SSOTicketComposer, after ClientHelloComposer. */
export class ReconnectComposer implements IOutgoingPacket<ReconnectComposerType> {
    public constructor(private params: ReconnectComposerType) { }

    public compose(): (number | string | boolean)[] {
        return [
            this.params.token,
        ];
    }
}
