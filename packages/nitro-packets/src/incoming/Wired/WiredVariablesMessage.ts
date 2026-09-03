import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { WiredValueType, WiredVariableScope } from '@nitrodevco/nitro-api';

/** The room's variable definitions, then what its room-scoped names currently hold. */
export type WiredVariablesMessageType = {
    names: string[];
    displayNames: string[];
    scopes: WiredVariableScope[];
    valueTypes: WiredValueType[];
    persistent: boolean[];
    defaults: string[];
    /** The names that have a live room-scoped value, paired with `values`. */
    valueNames: string[];
    values: string[];
};

export class WiredVariablesMessage implements IIncomingPacket<WiredVariablesMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredVariablesMessageType {
        const packet: WiredVariablesMessageType = {
            names: [],
            displayNames: [],
            scopes: [],
            valueTypes: [],
            persistent: [],
            defaults: [],
            valueNames: [],
            values: [],
        };

        let nameCount = wrapper.readInt();

        while (nameCount > 0) {
            packet.names.push(wrapper.readString());

            nameCount--;
        }

        let displayCount = wrapper.readInt();

        while (displayCount > 0) {
            packet.displayNames.push(wrapper.readString());

            displayCount--;
        }

        let scopeCount = wrapper.readInt();

        while (scopeCount > 0) {
            packet.scopes.push(wrapper.readInt());

            scopeCount--;
        }

        let valueTypeCount = wrapper.readInt();

        while (valueTypeCount > 0) {
            packet.valueTypes.push(wrapper.readInt());

            valueTypeCount--;
        }

        let persistentCount = wrapper.readInt();

        while (persistentCount > 0) {
            packet.persistent.push(wrapper.readBoolean());

            persistentCount--;
        }

        let defaultCount = wrapper.readInt();

        while (defaultCount > 0) {
            packet.defaults.push(wrapper.readString());

            defaultCount--;
        }

        let valueNameCount = wrapper.readInt();

        while (valueNameCount > 0) {
            packet.valueNames.push(wrapper.readString());

            valueNameCount--;
        }

        let valueCount = wrapper.readInt();

        while (valueCount > 0) {
            packet.values.push(wrapper.readString());

            valueCount--;
        }

        return packet;
    }
}
