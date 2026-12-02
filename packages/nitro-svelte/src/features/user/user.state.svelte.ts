import type { IUserInfo } from '@nitrodevco/nitro-api';
import { AvatarGenderType, ClubLevelEnum } from '@nitrodevco/nitro-api';
import {
    InfoRetrieveComposer,
    GetIgnoredUsersComposer,
    IgnoreUserComposer,
    UnignoreUserComposer,
} from '@nitrodevco/nitro-packets';

import { PlayerRespectState } from './respect.state.svelte';
import { TimerBag } from '#base/lib/TimerBag';
import { connectionScope } from '#base/runtime/session/scopes';
import { socket } from '#base/runtime/net/socket.svelte';

const INITIAL_INFO: IUserInfo = {
    userId: -1,
    name: '',
    figure: '',
    sex: AvatarGenderType.Male,
    customData: '',
    realName: '',
    directMail: false,
    respectTotal: 0,
    respectLeft: 0,
    petRespectLeft: 0,
    streamPublishingAllowed: false,
    lastAccessDate: '',
    nameChangeAllowed: false,
    accountSafetyLocked: false,
};

/*
 * Own-user state (info + rights). Connection-scoped: a new server session
 * starts from a clean slate. The friends and wallet domains join here as the
 * corresponding views land. Wire I/O stays inside this class — views call
 * refresh(), never compose packets themselves.
 */
export class UserState {
    private allowedPerks: readonly string[] = $state.raw([]);

    hasPerk(code: string): boolean {
        return this.allowedPerks.includes(code);
    }

    setAllowedPerks(codes: string[]): void {
        this.allowedPerks = codes;
    }

    ignoredUserIds: readonly number[] = $state.raw([]);

    setIgnoredUsers(ids: readonly number[]): void {
        this.ignoredUserIds = [...ids];
    }

    refreshIgnoredUsers(): void {
        socket.send(new GetIgnoredUsersComposer({}));
    }

    ignoreUser(userId: number): void {
        socket.send(new IgnoreUserComposer({ userId }));
    }

    unignoreUser(name: string): void {
        socket.send(new UnignoreUserComposer({ name }));
    }

    readonly respect = new PlayerRespectState(
        () => this.userId,
        () => this.info.respectLeft,
        (respectTotal, respectLeft) => {
            this.info = { ...this.info, respectTotal, respectLeft };
        },
    );
    giveRespect(playerId: number): boolean {
        return this.respect.give(playerId);
    }
    info: IUserInfo = $state.raw(INITIAL_INFO);
    clubLevel = $state(0);
    clubDaysRemaining = $state(0);
    wasClubMember = $state(false);
    private readonly clubTimer = new TimerBag();
    securityLevel = $state(0);
    isAmbassador = $state(false);
    noobnessLevel = $state(0);

    readonly userId: number = $derived(this.info.userId);
    readonly name: string = $derived(this.info.name);
    readonly figure: string = $derived(this.info.figure);
    readonly gender: AvatarGenderType = $derived(this.info.sex);

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    /** Ask the server for the own-user object (start of session / reconnect). */
    refresh(): void {
        socket.send(new InfoRetrieveComposer({}));
    }

    reset(): void {
        this.allowedPerks = [];
        this.respect.reset();
        this.ignoredUserIds = [];
        this.info = INITIAL_INFO;
        this.clubLevel = 0;
        this.clubTimer.disposeAll();
        this.clubDaysRemaining = 0;
        this.wasClubMember = false;
        this.securityLevel = 0;
        this.isAmbassador = false;
        this.noobnessLevel = 0;
    }

    setUserInfo(info: IUserInfo): void {
        this.info =
            this.respect.day && this.info.userId === info.userId
                ? {
                      ...info,
                      respectTotal: this.info.respectTotal,
                      respectLeft: this.info.respectLeft,
                  }
                : { ...info };
    }

    setName(name: string, nameChangeAllowed: boolean): void {
        this.info = { ...this.info, name, nameChangeAllowed };
    }

    setFigure(figure: string, sex: string): void {
        this.info = { ...this.info, figure, sex: sex as IUserInfo['sex'] };
    }

    setAccountSafetyLocked(accountSafetyLocked: boolean): void {
        this.info = { ...this.info, accountSafetyLocked };
    }

    setEmailVerified(directMail: boolean): void {
        this.info = { ...this.info, directMail };
    }

    setRights(clubLevel: number, securityLevel: number, isAmbassador: boolean): void {
        this.clubLevel = clubLevel;
        this.securityLevel = securityLevel;
        this.isAmbassador = isAmbassador;
    }

    setClubSubscription(
        vip: boolean,
        minutes: number,
        hasEverBeenMember: boolean,
    ): void {
        this.wasClubMember = hasEverBeenMember;
        this.clubTimer.disposeAll();
        const day = 86_400_000;
        const expires = Date.now() + Math.max(0, minutes) * 60_000;
        const update = () => {
            const remaining = Math.max(0, expires - Date.now());
            this.clubLevel =
                remaining === 0
                    ? ClubLevelEnum.None
                    : vip
                      ? ClubLevelEnum.Vip
                      : ClubLevelEnum.Club;
            this.clubDaysRemaining = Math.ceil(remaining / day);
            if (remaining > 0)
                this.clubTimer.timeout(
                    update,
                    remaining - (this.clubDaysRemaining - 1) * day,
                );
        };
        update();
    }

    setNoobnessLevel(noobnessLevel: number): void {
        this.noobnessLevel = noobnessLevel;
    }

    increasePetRespects(): void {
        this.info = { ...this.info, petRespectLeft: this.info.petRespectLeft + 1 };
    }

    decreasePetRespects(): void {
        this.info = {
            ...this.info,
            petRespectLeft: Math.max(0, this.info.petRespectLeft - 1),
        };
    }
}

export const user = new UserState();
