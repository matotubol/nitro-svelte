import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';

export type HabboAchievementNotificationMessageType = {
    type: number;
    level: number;
    badgeId: number;
    badgeCode: string;
    pointsTotal: number;
    levelRewardPoints: number;
    levelRewardPointType: number;
    bonusPoints: number;
    achievementId: number;
    removedBadgeCode: string;
    category: string;
    showDialogToUser: boolean;
    ownerCount: number;
    badgeRarityId: number;
};

export class HabboAchievementNotificationMessage implements IIncomingPacket<HabboAchievementNotificationMessageType> {
    public parse(
        wrapper: IMessageDataWrapper,
    ): HabboAchievementNotificationMessageType {
        return {
            type: wrapper.readInt(),
            level: wrapper.readInt(),
            badgeId: wrapper.readInt(),
            badgeCode: wrapper.readString(),
            pointsTotal: wrapper.readInt(),
            levelRewardPoints: wrapper.readInt(),
            levelRewardPointType: wrapper.readInt(),
            bonusPoints: wrapper.readInt(),
            achievementId: wrapper.readInt(),
            removedBadgeCode: wrapper.readString(),
            category: wrapper.readString(),
            showDialogToUser: wrapper.readBoolean(),
            ownerCount: wrapper.readInt(),
            badgeRarityId: wrapper.readInt(),
        };
    }
}
