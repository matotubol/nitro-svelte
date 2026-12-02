import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type GiftWrappingConfigurationEventMessageType = {
    enabled: boolean;
    price: number;
    wrappingSprites: number[];
    boxes: number[];
    ribbons: number[];
    defaultSprites: number[];
};

function readChoices(wrapper: IMessageDataWrapper): number[] {
    const count = wrapper.readInt();
    if (count < 0) throw new RangeError('Invalid wrapping choice count');
    const choices: number[] = [];
    for (let i = 0; i < count; i++) {
        if (!wrapper.bytesAvailable) throw new RangeError('Truncated wrapping choices');
        choices.push(wrapper.readInt());
    }
    return choices;
}

export class GiftWrappingConfigurationEventMessage implements IIncomingPacket<GiftWrappingConfigurationEventMessageType> {
    public parse(
        wrapper: IMessageDataWrapper,
    ): GiftWrappingConfigurationEventMessageType {
        const packet: GiftWrappingConfigurationEventMessageType = {
            enabled: wrapper.readBoolean(),
            price: wrapper.readInt(),
            wrappingSprites: readChoices(wrapper),
            boxes: readChoices(wrapper),
            ribbons: readChoices(wrapper),
            defaultSprites: readChoices(wrapper),
        };

        return packet;
    }
}
