import {
    AvatarExpressionEnum,
    PostureTypeEnum,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import {
    AvatarExpressionComposer,
    ChangePostureComposer,
    DanceComposer,
    SignComposer,
} from '@nitrodevco/nitro-packets';
import { config } from '#base/core/config.state.svelte';
import { socket } from '#base/core/net/socket.svelte';
import { room } from '#base/core/room/room.state.svelte';
import { roomSelection } from '#base/core/room/roomSelection.state.svelte';
import { roomUnits } from '#base/core/room/roomUnits.state.svelte';
import { user } from '#base/core/user/user.state.svelte';
import { roomScope } from '#base/lib/Scope';
import { chat } from '../chat/chat.state.svelte';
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
        return avatarMenuPermissions({
            active:
                room.isInRoom && unit?.userType === RoomObjectUserType.User && !!handle,
            self: unit?.webId === user.userId,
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
        if (action === 'whisper') chat.beginWhisper(unit.name);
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
