import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type AvatarEffectAddedMessageType = {
    effectId: number;
    duration: number;
    isPermanent: boolean;
};

export class AvatarEffectAddedMessage implements IIncomingPacket<AvatarEffectAddedMessageType> {
    public parse(wrapper: IMessageDataWrapper): AvatarEffectAddedMessageType {
        return {
            effectId: wrapper.readInt(),
            duration: wrapper.readInt(),
            isPermanent: wrapper.readBoolean(),
        };
    }
}
