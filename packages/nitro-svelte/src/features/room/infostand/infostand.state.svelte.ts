import { RoomObjectCategoryEnum, SecurityLevelEnum } from '@nitrodevco/nitro-api';
import {
    ChangeMottoComposer,
    GetPetInfoComposer,
    GetRelationshipStatusInfoComposer,
    GetSelectedBadgesComposer,
} from '@nitrodevco/nitro-packets';
import type { PetInfoMessageType } from '@nitrodevco/nitro-packets';
import { LruCache } from '#base/lib/LruCache';
import { InfostandFurniturePreview } from './infostandFurniturePreview';
import { renderFurnitureSnapshot } from '#base/runtime/stage/furnitureSnapshot';
import { renderPetSnapshot } from '#base/runtime/stage/petSnapshot';
import type { SnapshotImage } from '@nitrodevco/nitro-renderer';
import type { RoomFurniInfo } from './infostandFurnitureInfo';
import { config } from '#base/runtime/config/config.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { room } from '#base/features/room/room.state.svelte';
import { roomBuild } from '#base/features/room/roomBuild.state.svelte';
import { roomSelection } from '#base/features/room/roomSelection.state.svelte';
import { user } from '#base/features/user/api';
import { roomScope } from '#base/runtime/session/scopes';
import { readFurniInfo } from './infostandFurnitureInfo';
import { infostandFurniturePermissions } from './infostandPermissions';

export type InfostandRelationship = {
    type: number;
    count: number;
    userId: number;
    name: string;
    figure: string;
};
export type InfostandBadge = {
    slot: number;
    code: string;
    ownerCount: number;
    rarity: number;
};
export class InfostandState {
    badges: Readonly<Record<number, readonly InfostandBadge[]>> = $state.raw({});
    relationships: Readonly<Record<number, readonly InfostandRelationship[]>> =
        $state.raw({});
    petInfo = $state.raw<PetInfoMessageType>();
    private requestedPetId = 0;
    private lastMottoAt = -Infinity;
    private readonly furniturePreviews = new InfostandFurniturePreview(
        renderFurnitureSnapshot,
    );
    private readonly petPreviews = new LruCache<
        string,
        Promise<SnapshotImage | undefined>
    >(32);
    constructor() {
        roomScope.onReset(() => this.reset());
    }
    setBadges(userId: number, badges: readonly InfostandBadge[]): void {
        this.badges = { ...this.badges, [userId]: badges };
    }
    setRelationships(userId: number, entries: readonly InfostandRelationship[]): void {
        this.relationships = { ...this.relationships, [userId]: entries };
    }
    requestPlayer(userId: number): void {
        socket.send(new GetSelectedBadgesComposer({ userId }));
        if (config.values['relationship.status.enabled'] !== false)
            socket.send(new GetRelationshipStatusInfoComposer({ userId }));
    }
    requestPet(petId: number): void {
        if (petId <= 0) return;
        if (petId !== this.requestedPetId) this.petInfo = undefined;
        this.requestedPetId = petId;
        socket.send(new GetPetInfoComposer({ petId }));
    }
    receivePetInfo(data: PetInfoMessageType): void {
        if (data.petId > 0 && data.petId === this.requestedPetId) this.petInfo = data;
    }
    changeMotto(userId: number, text: string): void {
        if (
            userId !== user.userId ||
            config.values['infostand.motto.change.enabled'] === false
        )
            return;
        const now = Date.now();
        if (now - this.lastMottoAt < 2000) return;
        socket.send(new ChangeMottoComposer({ text }));
        this.lastMottoAt = now;
    }
    furnitureAction(action: 'move' | 'rotate' | 'pickup' | 'use'): void {
        const selected = roomSelection.selected;
        const stage = room.stage;
        if (!selected || !stage || selected.category === RoomObjectCategoryEnum.Unit)
            return;
        const info = readFurniInfo(stage, selected.objectId, selected.category);
        if (!info) return;
        const allowed = infostandFurniturePermissions({
            category: selected.category,
            owned: info.ownerId === user.userId,
            roomOwner: room.isOwner,
            controllerLevel: room.controllerLevel,
            moderator: user.securityLevel >= SecurityLevelEnum.Moderator,
            spectator: room.isSpectator,
            stickie: info.type.startsWith('post_it'),
            usagePolicy: info.usagePolicy,
            useEnabled: config.values['infostand.use.button.enabled'] === true,
        });
        if (!allowed[action]) return;
        if (action === 'move')
            roomBuild.beginMove(selected.objectId, selected.category);
        else if (action === 'rotate')
            roomBuild.rotate(selected.objectId, selected.category, true);
        else if (action === 'pickup')
            roomBuild.pickUp(selected.objectId, selected.category);
        else room.useFurni(selected.objectId, selected.category, 0);
    }
    furnitureImage(info: RoomFurniInfo): Promise<SnapshotImage | undefined> {
        return this.furniturePreviews.get(info);
    }
    petImage(figure: string): Promise<SnapshotImage | undefined> {
        const cached = this.petPreviews.get(figure);
        if (cached) return cached;

        const pending = renderPetSnapshot(figure).then(
            image => {
                if (!image && this.petPreviews.get(figure) === pending)
                    this.petPreviews.delete(figure);
                return image;
            },
            error => {
                if (this.petPreviews.get(figure) === pending)
                    this.petPreviews.delete(figure);
                throw error;
            },
        );
        this.petPreviews.set(figure, pending);
        return pending;
    }
    reset(): void {
        this.furniturePreviews.clear();
        this.petPreviews.clear();
        this.badges = {};
        this.relationships = {};
        this.petInfo = undefined;
        this.requestedPetId = 0;
        this.lastMottoAt = -Infinity;
    }
}
export const infostand = new InfostandState();
