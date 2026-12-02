import { RoomObjectUserType, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import { untrack } from 'svelte';
import type { RoomUnit } from './roomUnits.state.svelte';

export function projectRoomRestrictions(
    stage: Pick<RoomStage, 'update'> | undefined,
    units: readonly RoomUnit[],
    ignoredIds: readonly number[],
    isBlocked: (playerId: number) => boolean,
): void {
    if (!stage) return;
    for (const unit of units) {
        if (unit.userType !== RoomObjectUserType.User) continue;
        const blocked = isBlocked(unit.webId);
        const ignored = ignoredIds.includes(unit.webId);
        untrack(() => {
            stage.update.updateUserAction(
                unit.objectId,
                RoomObjectVariableEnum.Blocked,
                Number(blocked),
            );
            stage.update.updateUserAction(
                unit.objectId,
                RoomObjectVariableEnum.FigureIsMuted,
                Number(ignored),
            );
        });
    }
}
