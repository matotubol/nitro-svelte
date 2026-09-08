import { RoomObjectCategoryEnum, RoomObjectUserType } from '@nitrodevco/nitro-api';

import type { RoomSelection } from '#base/features/room/roomSelection.state.svelte';
import type { RoomUnit } from '#base/features/room/roomUnits.state.svelte';

type AvatarSelection = Pick<RoomSelection, 'objectId' | 'category' | 'userType'>;
type AvatarUnit = Pick<RoomUnit, 'objectId' | 'userType'>;

/** Called on a selection event, including a repeated click on the same avatar. */
export function toggleAvatarMenu(
    current: number | undefined,
    selection: AvatarSelection | undefined,
): number | undefined {
    if (
        selection?.category !== RoomObjectCategoryEnum.Unit ||
        selection.userType !== RoomObjectUserType.User
    ) {
        return undefined;
    }

    return current === selection.objectId ? undefined : selection.objectId;
}

/** Revalidate presentation against room facts without reopening a dismissed menu. */
export function validAvatarMenuTarget(
    current: number | undefined,
    selection: AvatarSelection | undefined,
    unit: AvatarUnit | undefined,
): number | undefined {
    if (
        current === undefined ||
        selection?.category !== RoomObjectCategoryEnum.Unit ||
        selection.userType !== RoomObjectUserType.User ||
        selection.objectId !== current ||
        unit?.objectId !== current ||
        unit.userType !== RoomObjectUserType.User
    ) {
        return undefined;
    }

    return current;
}
