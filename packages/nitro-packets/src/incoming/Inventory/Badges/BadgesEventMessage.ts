import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { parseBadge } from './parseBadge';
import type { BadgeData } from './parseBadge';

export type BadgesEventMessageType = {
    totalFragments: number;
    fragmentNo: number;
    badges: BadgeData[];
};

export class BadgesEventMessage implements IIncomingPacket<BadgesEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): BadgesEventMessageType {
        const totalFragments = wrapper.readInt();
        const fragmentNo = wrapper.readInt();
        const count = wrapper.readInt();
        if (
            totalFragments < 1 ||
            totalFragments > 10000 ||
            fragmentNo < 0 ||
            fragmentNo >= totalFragments ||
            count < 0 ||
            count > 10000
        )
            throw new RangeError('Invalid badge inventory fragment');
        const badges: BadgeData[] = [];
        for (let index = 0; index < count; index++) badges.push(parseBadge(wrapper));
        return { totalFragments, fragmentNo, badges };
    }
}
