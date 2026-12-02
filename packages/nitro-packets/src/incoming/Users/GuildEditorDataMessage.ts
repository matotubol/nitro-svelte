import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../codec/readPacketList';

const readDefinition = (wrapper: IMessageDataWrapper) => ({
    partId: wrapper.readInt(),
    fileName: wrapper.readString(),
    maskFileName: wrapper.readString(),
});
const readColor = (wrapper: IMessageDataWrapper) => ({
    colorId: wrapper.readInt(),
    color: wrapper.readString(),
});

export type GuildEditorDataMessageType = {
    baseParts: ReturnType<typeof readDefinition>[];
    symbolParts: ReturnType<typeof readDefinition>[];
    badgeColors: ReturnType<typeof readColor>[];
    primaryColors: ReturnType<typeof readColor>[];
    secondaryColors: ReturnType<typeof readColor>[];
};

export class GuildEditorDataMessage implements IIncomingPacket<GuildEditorDataMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildEditorDataMessageType {
        return {
            baseParts: readPacketList(wrapper, readDefinition),
            symbolParts: readPacketList(wrapper, readDefinition),
            badgeColors: readPacketList(wrapper, readColor),
            primaryColors: readPacketList(wrapper, readColor),
            secondaryColors: readPacketList(wrapper, readColor),
        };
    }
}
