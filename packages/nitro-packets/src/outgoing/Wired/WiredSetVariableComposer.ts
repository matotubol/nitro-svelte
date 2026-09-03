import { IOutgoingPacket, WiredSubjectKind } from '@nitrodevco/nitro-api';

export type WiredSetVariableComposerType = {
    name: string;
    /** Which kind of thing the value is about; None for the room itself. */
    subjectKind: WiredSubjectKind;
    /** The stable id within that kind — a player id, a furniture id. */
    subjectId: number;
    valueJson: string;
};

export class WiredSetVariableComposer implements IOutgoingPacket<WiredSetVariableComposerType> {
    public constructor(private params: WiredSetVariableComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.name,
            this.params.subjectKind,
            this.params.subjectId,
            this.params.valueJson,
        ];
    }
}
