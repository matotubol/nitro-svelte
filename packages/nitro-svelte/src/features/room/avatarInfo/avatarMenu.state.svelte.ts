import {
    AvatarExpressionEnum,
    PostureTypeEnum,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
    RoomObjectVariableEnum,
    RoomTradeModeEnum,
} from '@nitrodevco/nitro-api';
import {
    AvatarExpressionComposer,
    ChangePostureComposer,
    DanceComposer,
    SignComposer,
} from '@nitrodevco/nitro-packets';
import { config } from '#base/runtime/config/config.state.svelte';
import { friends } from '#base/features/friends/api';
import { socket } from '#base/runtime/net/socket.svelte';
import { room } from '#base/features/room/room.state.svelte';
import { roomModeration } from '#base/features/room/roomModeration.state.svelte';
import { roomSelection } from '#base/features/room/roomSelection.state.svelte';
import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
import { user } from '#base/features/user/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';
import { chat } from '../chat/chat.state.svelte';
import { trading } from '../trading/trading.state.svelte';
import { avatarMenuPermissions, type AvatarMenuAction } from './avatarMenuPermissions';

export class AvatarMenuState {
    page: 'main' | 'expressions' | 'dance' | 'signs' = $state('main');

    constructor() {
        roomScope.onReset(() => this.reset());
    }

    permissions(): ReturnType<typeof avatarMenuPermissions> {
        void roomUnits.avatarStateRevision;
        const selected = roomSelection.selected;
        const unit =
            selected?.category === RoomObjectCategoryEnum.Unit
                ? roomUnits.unit(selected.objectId)
                : undefined;
        const handle = unit
            ? room.stage?.objects.get(RoomObjectCategoryEnum.Unit, unit.objectId)
            : undefined;
        const tradeType = roomModeration.current?.tradeType;
        const hasTradingRights = (level: number) => level !== 0 && level !== 2;
        return avatarMenuPermissions({
            active:
                room.isInRoom && unit?.userType === RoomObjectUserType.User && !!handle,
            self: unit?.webId === user.userId,
            ignored: !!unit && user.ignoredUserIds.includes(unit.webId),
            friendship: unit ? friends.status(unit.webId) : 'loading',
            respectLeft: user.info.respectLeft,
            respectUnlimited: user.respect.unlimited,
            respectCanRefill: user.respect.canRefill,
            respectBusy: user.respect.busy,
            relationshipsEnabled:
                config.values['relationship.status.enabled'] !== false,
            canTrade:
                !user.info.accountSafetyLocked &&
                (tradeType === RoomTradeModeEnum.Everyone ||
                    (tradeType === RoomTradeModeEnum.RoomOwnerAndRights &&
                        (room.isOwner ||
                            hasTradingRights(room.controllerLevel) ||
                            hasTradingRights(unit?.controllerLevel ?? 0)))),
            spectator: room.isSpectator,
            clubLevel: user.clubLevel,
            // The server effect gates actions immediately; the renderer can delay
            // its visual application or insert a swimming transition. Activated
            // inventory-effect state is not ported, so this gate is conservative.
            effect:
                unit?.effectId ??
                handle?.getModelValue<number>(RoomObjectVariableEnum.FigureEffect) ??
                0,
            dancing:
                (handle?.getModelValue<number>(RoomObjectVariableEnum.FigureDance) ??
                    0) > 0,
            posture:
                handle?.getModelValue<string>(RoomObjectVariableEnum.FigurePosture) ??
                '',
            canStandUp:
                (handle?.getModelValue<number>(
                    RoomObjectVariableEnum.FigureCanStandUp,
                ) ?? 0) > 0,
            sittingEnabled: config.values['avatar.sitting.enabled'] === true,
            signsEnabled: config.values['avatar.signs.enabled'] === true,
            sixSevenEnabled: config.values['avatar.expression.67.enabled'] === true,
        });
    }

    act(action: AvatarMenuAction, expectedObjectId: number): boolean {
        const selected = roomSelection.selected;
        if (
            !selected ||
            selected.objectId !== expectedObjectId ||
            !this.permissions()[action].enabled
        )
            return false;
        const unit = roomUnits.unit(selected.objectId);
        if (!unit) return false;
        if (action === 'change_looks') windows.show('avatarEditor');
        else if (action === 'whisper') chat.beginWhisper(unit.name);
        else if (action === 'friend') return friends.request(unit.webId);
        else if (action === 'replenish_respect') return user.respect.offerRefill();
        else if (action === 'respect') return user.giveRespect(unit.webId);
        else if (action === 'trade')
            return trading.requestOpen(unit.objectId, unit.webId);
        else if (action === 'no_relationship' || action.startsWith('relationship_')) {
            const types = {
                no_relationship: 0,
                relationship_heart: 1,
                relationship_smile: 2,
                relationship_bobba: 3,
            };
            return friends.setRelationship(
                unit.webId,
                types[action as keyof typeof types],
            );
        } else if (action === 'ignore') user.ignoreUser(unit.webId);
        else if (action === 'unignore') user.unignoreUser(unit.name);
        else if (action.startsWith('sign_'))
            socket.send(new SignComposer({ signType: Number(action.slice(5)) }));
        else if (action === 'sit' || action === 'stand')
            socket.send(
                new ChangePostureComposer({
                    postureType:
                        action === 'sit' ? PostureTypeEnum.Sit : PostureTypeEnum.Stand,
                }),
            );
        else if (action.startsWith('dance'))
            socket.send(
                new DanceComposer({
                    danceType:
                        action === 'dance_stop'
                            ? 0
                            : action === 'dance'
                              ? 1
                              : Number(action.slice(-1)),
                }),
            );
        else {
            const expressions = {
                '67': AvatarExpressionEnum.SixSeven,
                wave: AvatarExpressionEnum.Wave,
                laugh: AvatarExpressionEnum.Laugh,
                blow: AvatarExpressionEnum.Blow,
                idle: AvatarExpressionEnum.Idle,
            };
            socket.send(
                new AvatarExpressionComposer({
                    expressionType: expressions[action as keyof typeof expressions],
                }),
            );
        }
        return true;
    }

    setPage(page: AvatarMenuState['page']): void {
        this.page = page;
    }

    reset(): void {
        this.page = 'main';
    }
}

export const avatarMenu = new AvatarMenuState();
