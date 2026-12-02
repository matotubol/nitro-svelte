import { ChangeUserNameResultMessageCode } from '@nitrodevco/nitro-api';
import { IgnoredUsersMessage, IgnoreResultMessage } from '@nitrodevco/nitro-packets';
import {
    ChangeUserNameResultMessage,
    EmailStatusResultEventMessage,
    FigureUpdateEventMessage,
    NoobnessLevelMessage,
    PerkAllowancesMessage,
    PetRespectFailedMessage,
    RespectStateMessage,
    ScrSendUserInfoMessage,
    UserNameChangedMessage,
    UserObjectMessage,
    UserRightsMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';
import { user } from '../user.state.svelte';

/*
 * Packet → state bridge for the own user. Handlers are plain functions built
 * on listen(), called during a component's init — MainView owns this one, so
 * every subscription dies with MainView. This is the template for the other
 * app-level handlers (room presence, wallet, room-stage bridges).
 */
export const userHandler = (): void => {
    listen(FigureUpdateEventMessage, data => user.setFigure(data.figure, data.gender));

    listen(UserObjectMessage, data => {
        user.setUserInfo(data.userInfo);
        user.refreshIgnoredUsers();
    });
    listen(IgnoredUsersMessage, data => user.setIgnoredUsers(data.userIds));
    // Fetch the authoritative list, including any oldest entry evicted at the limit.
    listen(IgnoreResultMessage, () => user.refreshIgnoredUsers());

    listen(NoobnessLevelMessage, data => user.setNoobnessLevel(data.noobnessLevel));
    listen(PerkAllowancesMessage, ({ perks }) =>
        user.setAllowedPerks(perks.filter(perk => perk.allowed).map(perk => perk.code)),
    );

    listen(UserRightsMessage, data =>
        user.setRights(data.clubLevel, data.securityLevel, data.isAmbassador),
    );
    listen(ScrSendUserInfoMessage, data => {
        if (data.productName === 'club_habbo')
            user.setClubSubscription(
                data.isVIP,
                data.minutesUntilExpiration,
                data.hasEverBeenMember,
            );
    });

    listen(RespectStateMessage, data => user.respect.apply(data));
    listen(PetRespectFailedMessage, () => user.decreasePetRespects());

    listen(ChangeUserNameResultMessage, data => {
        if (data.resultCode !== ChangeUserNameResultMessageCode.NameOk) return;

        user.setName(data.name, false);
    });

    listen(UserNameChangedMessage, data => {
        if (data.webId !== user.userId) return;

        user.setName(data.newName, false);
    });

    listen(EmailStatusResultEventMessage, data =>
        user.setEmailVerified(data.isVerified),
    );
};
