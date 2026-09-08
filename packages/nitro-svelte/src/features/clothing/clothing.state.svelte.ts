import {
    RoomObjectCategoryEnum,
    RoomObjectVariableEnum,
    type AvatarGenderType,
} from '@nitrodevco/nitro-api';
import {
    BindClothingComposer,
    UpdateFigureDataComposer,
} from '@nitrodevco/nitro-packets';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { TimerBag } from '#base/lib/TimerBag';
import { figureData } from '#base/runtime/assets/figureData.state.svelte';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { room } from '#base/features/room/api';
import { user } from '#base/features/user/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { clothingFigure, uniqueClothingValues } from './clothingFigure';

type ClothingRequest = {
    objectId: number;
    className: string;
    name: string;
    figure: string;
    gender: AvatarGenderType;
    originalFigure: string;
};

export class ClothingState {
    owned: readonly number[] = $state.raw([]);
    boundFurnitureNames: readonly string[] = $state.raw([]);
    dialog: ClothingRequest | undefined = $state.raw(undefined);
    private pending: (ClothingRequest & { sentAt: number }) | undefined;
    private readonly timers = new TimerBag();

    constructor() {
        roomScope.onReset(() => this.clearVisit());
        connectionScope.onReset(() => {
            this.owned = [];
            this.boundFurnitureNames = [];
        });
    }

    setOwned(ids: readonly number[]): void {
        this.owned = uniqueClothingValues(ids);
    }

    setOwnership(ids: readonly number[], names: readonly string[]): void {
        this.setOwned(ids);
        this.boundFurnitureNames = uniqueClothingValues(names);
        const pending = this.pending;
        if (!pending) return;
        if (Date.now() - pending.sentAt > 5000) {
            this.clearPending();
            return;
        }
        if (!this.boundFurnitureNames.includes(pending.className)) return;
        this.clearPending();
        // A different outfit chosen while binding must not be replaced by a late reply.
        if (user.figure === pending.originalFigure && user.gender === pending.gender)
            this.equip(pending);
    }

    open(objectId: number): void {
        if (this.pending && Date.now() - this.pending.sentAt <= 5000) return;
        this.clearPending();
        this.close();
        const request = this.resolve(objectId);
        if (!request) return;
        if (this.boundFurnitureNames.includes(request.className)) {
            this.equip(request);
            return;
        }
        const object = room.stage?.objects.get(RoomObjectCategoryEnum.Floor, objectId);
        if (
            object?.getModelValue<number>(RoomObjectVariableEnum.FurnitureOwnerId) !==
            user.userId
        )
            return;
        this.dialog = request;
        windows.show('clothing');
    }

    confirm(): void {
        const dialog = this.dialog;
        if (!dialog || this.pending) return;
        const current = this.resolve(dialog.objectId);
        const object = room.stage?.objects.get(
            RoomObjectCategoryEnum.Floor,
            dialog.objectId,
        );
        if (
            !current ||
            current.className !== dialog.className ||
            current.figure !== dialog.figure ||
            current.gender !== dialog.gender ||
            object?.getModelValue<number>(RoomObjectVariableEnum.FurnitureOwnerId) !==
                user.userId
        ) {
            this.close();
            return;
        }
        this.close();
        if (this.boundFurnitureNames.includes(current.className)) {
            this.equip(current);
            return;
        }
        this.pending = { ...current, sentAt: Date.now() };
        this.timers.timeout(() => this.clearPending(), 5000);
        socket.send(new BindClothingComposer({ objectId: current.objectId }));
    }

    close(): void {
        this.dialog = undefined;
        windows.hide('clothing');
    }

    clearVisit(): void {
        this.close();
        this.clearPending();
    }

    private clearPending(): void {
        this.pending = undefined;
        this.timers.disposeAll();
    }

    private equip(request: ClothingRequest): void {
        if (socket.phase === 'ready')
            socket.send(
                new UpdateFigureDataComposer({
                    gender: request.gender,
                    figure: request.figure,
                }),
            );
    }

    private resolve(objectId: number): ClothingRequest | undefined {
        if (
            socket.phase !== 'ready' ||
            !user.figure ||
            room.isSpectator ||
            !Number.isInteger(objectId) ||
            objectId <= 0 ||
            objectId > 0x7fffffff
        )
            return;
        const object = room.stage?.objects.get(RoomObjectCategoryEnum.Floor, objectId);
        const typeId = object?.getModelValue<number>(
            RoomObjectVariableEnum.FurnitureTypeId,
        );
        const product =
            typeId === undefined ? undefined : furniData.getFloorItem(typeId);
        if (!product || Number(product.specialType) !== 23) return;
        const figure = clothingFigure(
            user.figure,
            user.gender,
            product.customParams,
            figureData.data,
        );
        if (!figure) return;
        return {
            objectId,
            className: product.className,
            name: product.localizedName,
            figure,
            gender: user.gender,
            originalFigure: user.figure,
        };
    }
}

export const clothing = new ClothingState();
