import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type AvatarEffectActivatedMessageType = { effectId: number };

export class AvatarEffectActivatedMessage implements IIncomingPacket<AvatarEffectActivatedMessageType> {
    public parse(wrapper: IMessageDataWrapper): AvatarEffectActivatedMessageType {
        return { effectId: wrapper.readInt() };
    }
}
