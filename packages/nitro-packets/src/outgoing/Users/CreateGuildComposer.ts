import type { IOutgoingPacket, GuildBadgePart } from '@nitrodevco/nitro-api';
import { writeGuildBadgeParts } from '../../codec/guilds/guildRecords';

export type CreateGuildComposerType = {
    readonly name: string;
    readonly description: string;
    readonly roomId: number;
    readonly primaryColorId: number;
    readonly secondaryColorId: number;
    readonly badgeParts: readonly GuildBadgePart[];
    readonly operationId?: string;
    readonly quotedCost?: number;
};

export class CreateGuildComposer implements IOutgoingPacket<CreateGuildComposerType> {
    constructor(private readonly params: CreateGuildComposerType) {
        if (
            params.quotedCost !== undefined &&
            (!params.operationId ||
                !Number.isInteger(params.quotedCost) ||
                params.quotedCost < 0 ||
                params.quotedCost > 0x7fffffff)
        )
            throw new RangeError(
                'A quoted guild price requires a purchase ID and a nonnegative int32 price',
            );
    }

    public compose(): (number | string | boolean)[] {
        return [
            this.params.name,
            this.params.description,
            this.params.roomId,
            this.params.primaryColorId,
            this.params.secondaryColorId,
            ...writeGuildBadgeParts(this.params.badgeParts),
            ...(this.params.operationId === undefined ? [] : [this.params.operationId]),
            ...(this.params.quotedCost === undefined ? [] : [this.params.quotedCost]),
        ];
    }
}
