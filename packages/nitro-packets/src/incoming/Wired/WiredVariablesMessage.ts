import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { WiredSubjectKind, WiredValueType, WiredVariableScope } from '@nitrodevco/nitro-api';

/** The room's variable definitions, then what its room-scoped and furniture-scoped names currently hold, each value with whose it is. */
export type WiredVariablesMessageType = {
    names: string[];
    displayNames: string[];
    scopes: WiredVariableScope[];
    valueTypes: WiredValueType[];
    persistent: boolean[];
    defaults: string[];
    /** The names that have a live value, paired with `values`, `valueSubjectKinds` and `valueSubjectIds`. */
    valueNames: string[];
    values: string[];
    /** Whose each value is: None for the room's own, Furni for a piece's. */
    valueSubjectKinds: WiredSubjectKind[];
    /** The furniture id beside a Furni kind, 0 for the room's own. */
    valueSubjectIds: number[];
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
            valueSubjectKinds: [],
            valueSubjectIds: [],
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

        let subjectKindCount = wrapper.readInt();

        while (subjectKindCount > 0) {
            packet.valueSubjectKinds.push(wrapper.readInt());

            subjectKindCount--;
        }

        let subjectIdCount = wrapper.readInt();

        while (subjectIdCount > 0) {
            packet.valueSubjectIds.push(wrapper.readInt());

            subjectIdCount--;
        }

        return packet;
    }
}
