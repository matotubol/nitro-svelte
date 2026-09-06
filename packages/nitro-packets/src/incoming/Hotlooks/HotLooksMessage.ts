import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type HotLooksMessageType = { hotLooks: { gender: string; figure: string }[] };

export class HotLooksMessage implements IIncomingPacket<HotLooksMessageType> {
    public parse(wrapper: IMessageDataWrapper): HotLooksMessageType {
        const count = wrapper.readInt();
        if (count < 0 || count > 10000) throw new Error('Invalid hot looks count');
        return {
            hotLooks: Array.from({ length: count }, () => ({
                gender: wrapper.readString(),
                figure: wrapper.readString(),
            })),
        };
    }
}
