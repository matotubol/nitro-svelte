import type { IUserInfo } from '@nitrodevco/nitro-api';
import { AvatarGenderType } from '@nitrodevco/nitro-api';
import { InfoRetrieveComposer } from '@nitrodevco/nitro-packets';

import { connectionScope } from '#base/lib/Scope';
import { socket } from '../net/socket.svelte';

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
    info: IUserInfo = $state.raw(INITIAL_INFO);
    clubLevel = $state(0);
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
        this.info = INITIAL_INFO;
        this.clubLevel = 0;
        this.securityLevel = 0;
        this.isAmbassador = false;
        this.noobnessLevel = 0;
    }

    setUserInfo(info: IUserInfo): void {
        this.info = { ...info };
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

    setNoobnessLevel(noobnessLevel: number): void {
        this.noobnessLevel = noobnessLevel;
    }

    increasePetRespects(): void {
        this.info = { ...this.info, petRespectLeft: this.info.petRespectLeft + 1 };
    }

    decreasePetRespects(): void {
        this.info = { ...this.info, petRespectLeft: Math.max(0, this.info.petRespectLeft - 1) };
    }
}

export const user = new UserState();
