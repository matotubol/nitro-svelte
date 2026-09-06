import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

/** InfoStandFurniView.update / updatePickupMode. Server still authorizes each action. */
export function infostandFurniturePermissions(input: {
    category: RoomObjectCategoryEnum;
    owned: boolean;
    roomOwner: boolean;
    controllerLevel: number;
    moderator: boolean;
    spectator: boolean;
    stickie: boolean;
    usagePolicy: number;
    useEnabled: boolean;
}) {
    const rights = input.controllerLevel >= 1;
    const move =
        !input.spectator &&
        (rights || input.owned || input.roomOwner || input.moderator);
    const pickup =
        !input.spectator &&
        !input.stickie &&
        (input.owned ||
            input.moderator ||
            input.roomOwner ||
            input.controllerLevel >= 3);
    return {
        move,
        rotate: move && input.category === RoomObjectCategoryEnum.Floor,
        pickup,
        eject: pickup && !input.owned && !input.moderator,
        use:
            !input.spectator &&
            input.useEnabled &&
            (input.usagePolicy === 2 || (input.usagePolicy === 1 && rights)),
    };
}
