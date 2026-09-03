import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { WiredProgramOrigin, WiredProgramState } from '@nitrodevco/nitro-api';

/** The room's saved programs, one column per field — or, first, that the asker may not see them. */
export type WiredProgramListMessageType = {
    /** The asker lacks rights in this room; every column is empty when it is set. */
    denied: boolean;
    ids: number[];
    names: string[];
    enabled: boolean[];
    versions: number[];
    origins: WiredProgramOrigin[];
    nodeCounts: number[];
    states: WiredProgramState[];
};

export class WiredProgramListMessage implements IIncomingPacket<WiredProgramListMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredProgramListMessageType {
        const packet: WiredProgramListMessageType = {
            denied: wrapper.readBoolean(),
            ids: [],
            names: [],
            enabled: [],
            versions: [],
            origins: [],
            nodeCounts: [],
            states: [],
        };

        let idCount = wrapper.readInt();

        while (idCount > 0) {
            packet.ids.push(wrapper.readInt());

            idCount--;
        }

        let nameCount = wrapper.readInt();

        while (nameCount > 0) {
            packet.names.push(wrapper.readString());

            nameCount--;
        }

        let enabledCount = wrapper.readInt();

        while (enabledCount > 0) {
            packet.enabled.push(wrapper.readBoolean());

            enabledCount--;
        }

        let versionCount = wrapper.readInt();

        while (versionCount > 0) {
            packet.versions.push(wrapper.readInt());

            versionCount--;
        }

        let originCount = wrapper.readInt();

        while (originCount > 0) {
            packet.origins.push(wrapper.readInt());

            originCount--;
        }

        let nodeCountCount = wrapper.readInt();

        while (nodeCountCount > 0) {
            packet.nodeCounts.push(wrapper.readInt());

            nodeCountCount--;
        }

        let stateCount = wrapper.readInt();

        while (stateCount > 0) {
            packet.states.push(wrapper.readInt());

            stateCount--;
        }

        return packet;
    }
}
