import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';

export function parseAchievement(reader: IMessageDataWrapper) {
    const entry = {
        achievementId: reader.readInt(),
        level: reader.readInt(),
        badgeCode: reader.readString(),
        start: reader.readInt(),
        target: reader.readInt(),
        rewardPoints: reader.readInt(),
        rewardPointType: reader.readInt(),
        current: reader.readInt(),
        finalLevel: reader.readBoolean(),
        category: reader.readString(),
        subCategory: reader.readString(),
        levelCount: reader.readInt(),
        displayMethod: reader.readInt(),
        state: reader.readShort(),
    };
    if (
        entry.achievementId < 1 ||
        entry.level < 1 ||
        entry.level > entry.levelCount ||
        !entry.badgeCode
    )
        throw new RangeError('Invalid achievement record');
    return entry;
}

export type AchievementData = ReturnType<typeof parseAchievement>;
