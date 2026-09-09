import { MAX_EQUIPPED_BADGES } from '@nitrodevco/nitro-api';
import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type SetActivatedBadgesComposerType = { badgeCodes: readonly string[] };

export class SetActivatedBadgesComposer implements IOutgoingPacket<SetActivatedBadgesComposerType> {
    public constructor(private params: SetActivatedBadgesComposerType) {}

    public compose(): (number | string | boolean)[] {
        const { badgeCodes } = this.params;
        if (
            badgeCodes.length > MAX_EQUIPPED_BADGES ||
            badgeCodes.some(code => !code) ||
            new Set(badgeCodes).size !== badgeCodes.length
        )
            throw new RangeError('Invalid activated badge selection');
        // Exactly five one-based slot/code pairs, without a count prefix.
        return Array.from({ length: MAX_EQUIPPED_BADGES }, (_, index) => [
            index + 1,
            badgeCodes[index] ?? '',
        ]).flat();
    }
}
