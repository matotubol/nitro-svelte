import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type AvatarEffectsMessageType = {
    effects: {
        type: number;
        subType: number;
        duration: number;
        inactiveCount: number;
        secondsLeft: number;
        isPermanent: boolean;
    }[];
};

export class AvatarEffectsMessage implements IIncomingPacket<AvatarEffectsMessageType> {
    public parse(wrapper: IMessageDataWrapper): AvatarEffectsMessageType {
        const count = wrapper.readInt();
        if (count < 0 || count > 10000) throw new Error('Invalid effects count');
        return {
            effects: Array.from({ length: count }, () => ({
                type: wrapper.readInt(),
                subType: wrapper.readInt(),
                duration: wrapper.readInt(),
                inactiveCount: wrapper.readInt(),
                secondsLeft: wrapper.readInt(),
                isPermanent: wrapper.readBoolean(),
            })),
        };
    }
}
