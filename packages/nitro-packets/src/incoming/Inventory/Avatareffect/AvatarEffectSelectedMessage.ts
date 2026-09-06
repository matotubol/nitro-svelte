import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type AvatarEffectSelectedMessageType = { effectId: number };

export class AvatarEffectSelectedMessage implements IIncomingPacket<AvatarEffectSelectedMessageType> {
    public parse(wrapper: IMessageDataWrapper): AvatarEffectSelectedMessageType {
        return { effectId: wrapper.readInt() };
    }
}
