import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { parseAchievement, type AchievementData } from './parseAchievement';
export type { AchievementData } from './parseAchievement';
export type AchievementEventMessageType = { achievement: AchievementData };

export class AchievementEventMessage implements IIncomingPacket<AchievementEventMessageType> {
    public parse(reader: IMessageDataWrapper): AchievementEventMessageType {
        return { achievement: parseAchievement(reader) };
    }
}
