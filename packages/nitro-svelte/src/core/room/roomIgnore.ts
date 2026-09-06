import { RoomObjectUserType, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import type { RoomUnit } from './roomUnits.state.svelte';

export function projectRoomIgnores(
    stage: Pick<RoomStage, 'update'> | undefined,
    units: readonly RoomUnit[],
    ignoredIds: readonly number[],
): void {
    if (!stage) return;
    for (const unit of units) {
        if (unit.userType !== RoomObjectUserType.User) continue;
        stage.update.updateUserAction(
            unit.objectId,
            RoomObjectVariableEnum.FigureIsMuted,
            ignoredIds.includes(unit.webId) ? 1 : 0,
        );
    }
}
