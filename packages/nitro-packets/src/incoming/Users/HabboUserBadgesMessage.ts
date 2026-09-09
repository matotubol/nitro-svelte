import { MAX_EQUIPPED_BADGES } from '@nitrodevco/nitro-api';
import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type HabboUserBadgesMessageType = {
    userId: number;
    badges: { slot: number; code: string; ownerCount: number; rarity: number }[];
};

export class HabboUserBadgesMessage implements IIncomingPacket<HabboUserBadgesMessageType> {
    public parse(wrapper: IMessageDataWrapper): HabboUserBadgesMessageType {
        const userId = wrapper.readInt();
        const count = wrapper.readInt();
        if (count < 0 || count > MAX_EQUIPPED_BADGES)
            throw new RangeError('Invalid equipped badge count');
        const badges: HabboUserBadgesMessageType['badges'] = [];
        for (let index = 0; index < count; index++) {
            badges.push({
                slot: wrapper.readInt(),
                code: wrapper.readString(),
                ownerCount: wrapper.readInt(),
                rarity: wrapper.readInt(),
            });
        }
        return { userId, badges };
    }
}
