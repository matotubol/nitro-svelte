import { isPlayerBlocked, user } from '#base/features/user/api';
import { room } from '../room.state.svelte';
import { roomUnits } from '../roomUnits.state.svelte';
import { projectRoomRestrictions } from '../roomRestrictions';

export const roomRestrictionsHandler = (): void => {
    $effect(() => {
        projectRoomRestrictions(
            room.stage,
            roomUnits.all,
            user.ignoredUserIds,
            isPlayerBlocked,
        );
    });
};
