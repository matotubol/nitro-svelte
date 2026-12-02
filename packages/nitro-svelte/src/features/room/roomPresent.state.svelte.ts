import {
    FurnitureSpecialType,
    FurnitureTypeEnum,
    RoomObjectVariableEnum,
    LegacyDataType,
    MapDataType,
    RoomObjectCategoryEnum,
} from '@nitrodevco/nitro-api';
import {
    PresentOpenComposer,
    type PresentOpenedMessageType,
} from '@nitrodevco/nitro-packets';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import {
    canPlaceOwnedFurniture,
    loadInventoryForPlacement,
    placeOwnedFurniture,
} from '#base/features/inventory/api';
import { catalogNavigation } from '#base/features/catalog/api';
import { roomBuild } from './roomBuild.state.svelte';
import { user } from '#base/features/user/api';
import { TimerBag } from '#base/lib/TimerBag';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { roomScope } from '#base/runtime/session/scopes';
import { readFurniInfo, type RoomFurniInfo } from './infostand/infostandFurnitureInfo';
import { room } from './room.state.svelte';

const floor = RoomObjectCategoryEnum.Floor;

function presentCard(info: RoomFurniInfo) {
    const data = info.objectData;
    const tagged = data instanceof MapDataType && data.getValue('catalogGift') === '1';
    if (
        !tagged &&
        Number(furniData.getFloorItem(info.typeId)?.specialType) !==
            FurnitureSpecialType.Present
    )
        return;
    return {
        objectId: info.objectId,
        ownerId: info.ownerId,
        message:
            data instanceof MapDataType
                ? (data.getValue(tagged ? 'message' : 'MESSAGE') ?? '')
                : data instanceof LegacyDataType
                  ? data.getLegacyString().slice(1)
                  : '',
        sender:
            data instanceof MapDataType
                ? data.getValue(tagged ? 'sender' : 'PURCHASER_NAME')
                : undefined,
        figure:
            data instanceof MapDataType
                ? data.getValue(tagged ? 'figure' : 'PURCHASER_FIGURE')
                : undefined,
    };
}

export class RoomPresentState {
    card = $state.raw<ReturnType<typeof presentCard>>();
    prize = $state.raw<PresentOpenedMessageType>();
    opening = $state.raw<readonly number[]>([]);
    sender = $state.raw<{ name?: string; figure?: string }>();
    private pending?: {
        objectId: number;
        sender: { name?: string; figure?: string };
        reply?: PresentOpenedMessageType;
    };

    get canPlacePrize(): boolean {
        return (
            !!this.prize &&
            !this.prize.placedInRoom &&
            canPlaceOwnedFurniture(this.prize.placedItemId)
        );
    }

    placePrize(): void {
        if (
            this.canPlacePrize &&
            this.prize &&
            placeOwnedFurniture(this.prize.placedItemId)
        )
            this.close();
    }

    keepInInventory(): void {
        const prize = this.prize;
        if (!prize) return;
        if (prize.placedInRoom && prize.placedItemId > 0) {
            const category =
                prize.placedItemType === FurnitureTypeEnum.Wall
                    ? RoomObjectCategoryEnum.Wall
                    : floor;
            const object = room.stage?.objects.get(category, prize.placedItemId);
            if (
                !room.isSpectator &&
                object?.getModelValue<number>(
                    RoomObjectVariableEnum.FurnitureOwnerId,
                ) === user.userId
            )
                roomBuild.pickUp(prize.placedItemId, category);
        }
        this.close();
    }

    returnGift(): void {
        const recipient = this.card?.sender ?? this.sender?.name;
        if (!recipient) return;
        this.close();
        catalogNavigation.openReturnGift(recipient);
    }

    private readonly requestTimer = new TimerBag();
    private readonly animations = new TimerBag();

    constructor() {
        roomScope.onReset(() => this.reset());
    }

    inspect(info: RoomFurniInfo): boolean {
        if (info.category !== floor) return false;
        const card = presentCard(info);
        if (!card) return false;
        if (!this.pending && !this.opening.includes(info.objectId)) {
            this.prize = undefined;
            this.sender = undefined;
            this.card = card;
        }
        return true;
    }

    close(): void {
        this.card = undefined;
        this.prize = undefined;
        this.sender = undefined;
    }

    confirm(): void {
        const card = this.card;
        const stage = room.stage;
        if (
            !card ||
            !stage ||
            this.pending ||
            room.isSpectator ||
            room.phase !== 'ready'
        )
            return;
        const current = readFurniInfo(stage, card.objectId, floor);
        if (
            !current ||
            !presentCard(current) ||
            current.ownerId !== user.userId ||
            current.ownerId <= 0
        ) {
            this.close();
            return;
        }
        this.close();
        this.pending = {
            objectId: card.objectId,
            sender: { name: card.sender, figure: card.figure },
        };
        this.requestTimer.timeout(() => this.finish(), 10000);
        socket.send(new PresentOpenComposer({ objectId: card.objectId }));
    }

    removed(objectId: number, category: number = floor): void {
        if (category === floor && this.card?.objectId === objectId)
            this.card = undefined;
        const placed = this.prize ?? this.pending?.reply;
        if (
            placed?.placedInRoom &&
            placed.placedItemId === objectId &&
            category ===
                (placed.placedItemType === FurnitureTypeEnum.Wall
                    ? RoomObjectCategoryEnum.Wall
                    : floor)
        ) {
            const pickedUp = { ...placed, placedInRoom: false };
            if (this.prize) this.prize = pickedUp;
            else if (this.pending) this.pending.reply = pickedUp;
        }
    }

    failed(objectId: number): void {
        if (this.pending?.objectId === objectId) this.finish();
    }

    opened(prize: PresentOpenedMessageType): void {
        if (!this.pending || this.pending.reply) return;
        this.pending.reply = prize;
        if (!prize.placedInRoom && prize.placedItemId > 0) loadInventoryForPlacement();
        // The private prize and the room removal travel on separate delivery paths.
        if (!room.stage?.objects.get(floor, this.pending.objectId)) this.finish();
    }

    animateRemoval(stage: RoomStage, objectId: number, delay: number): boolean {
        if (delay <= 0) return false;
        const info = readFurniInfo(stage, objectId, floor);
        if (!info || !presentCard(info)) return false;
        if (this.opening.includes(objectId)) return true;
        const instance = stage.objects.get(floor, objectId)?.instanceId;
        this.removed(objectId);
        this.opening = [...this.opening, objectId];
        stage.update.updateFloorItem(
            objectId,
            undefined,
            undefined,
            1,
            info.objectData,
            info.extras,
        );
        this.animations.timeout(() => {
            if (stage.objects.get(floor, objectId)?.instanceId === instance)
                stage.update.removeFloorItem(objectId);
            this.opening = this.opening.filter(id => id !== objectId);
            if (this.pending?.objectId === objectId && this.pending.reply)
                this.finish();
        }, delay);
        return true;
    }

    private finish(): void {
        this.requestTimer.disposeAll();
        this.prize = this.pending?.reply;
        this.sender = this.prize ? this.pending?.sender : undefined;
        this.pending = undefined;
    }

    reset(): void {
        this.animations.disposeAll();
        this.requestTimer.disposeAll();
        this.pending = undefined;
        this.opening = [];
        this.close();
    }
}

export const roomPresent = new RoomPresentState();
