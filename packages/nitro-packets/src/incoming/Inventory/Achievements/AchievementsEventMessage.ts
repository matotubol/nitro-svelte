import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { parseAchievement, type AchievementData } from './parseAchievement';

export type AchievementsEventMessageType = {
    achievements: AchievementData[];
    defaultCategory: string;
};

export class AchievementsEventMessage implements IIncomingPacket<AchievementsEventMessageType> {
    public parse(reader: IMessageDataWrapper): AchievementsEventMessageType {
        const count = reader.readInt();
        if (count < 0 || count > 10000)
            throw new RangeError('Invalid achievement list length');
        const achievements = Array.from({ length: count }, () =>
            parseAchievement(reader),
        );
        return { achievements, defaultCategory: reader.readString() };
    }
}
