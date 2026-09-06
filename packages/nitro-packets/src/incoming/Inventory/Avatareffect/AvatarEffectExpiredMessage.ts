import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type AvatarEffectExpiredMessageType = { effectId: number };

export class AvatarEffectExpiredMessage implements IIncomingPacket<AvatarEffectExpiredMessageType> {
    public parse(wrapper: IMessageDataWrapper): AvatarEffectExpiredMessageType {
        return { effectId: wrapper.readInt() };
    }
}
