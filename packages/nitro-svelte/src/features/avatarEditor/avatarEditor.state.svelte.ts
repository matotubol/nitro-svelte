import { clothing } from '#base/features/clothing/api';
import { AvatarGenderType } from '@nitrodevco/nitro-api';
import {
    AvatarEffectActivatedComposer,
    AvatarEffectSelectedComposer,
    GetHotLooksComposer,
    GetSelectedNftWardrobeOutfitComposer,
    GetUserNftWardrobeComposer,
    GetWardrobeComposer,
    SaveUserNftWardrobeComposer,
    SaveWardrobeOutfitComposer,
    UpdateFigureDataComposer,
} from '@nitrodevco/nitro-packets';
import { TimerBag } from '#base/lib/TimerBag';
import { config } from '#base/runtime/config/config.state.svelte';
import { catalogNavigation } from '#base/features/catalog/api';
import { figureData } from '#base/runtime/assets/figureData.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { user } from '#base/features/user/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { AvatarEditorCategory, avatarEditorCategories } from './avatarEditorCategory';
import {
    editorColorLayers,
    editorColors,
    editorGender,
    editorSets,
    mandatoryEditorPart,
    normalizeEditorFigure,
    parseEditorFigure,
    serializeEditorFigure,
    sameEditorFigure,
    type AvatarEditorEffect,
    type AvatarEditorFigure,
    type AvatarEditorNft,
    type AvatarEditorOutfit,
} from './avatarEditorFigure';

export class AvatarEditorState {
    category = $state(AvatarEditorCategory.Generic);
    partType = $state('hd');
    gender = $state(AvatarGenderType.Male);
    parts: AvatarEditorFigure = $state.raw({});
    direction = $state(4);
    wardrobeOpen = $state(false);
    wardrobe: Partial<Record<number, AvatarEditorOutfit>> = $state.raw({});
    wardrobeLoaded = $state(false);
    readonly owned = $derived(clothing.owned);
    nfts: readonly AvatarEditorNft[] = $state.raw([]);
    nftsLoaded = $state(false);
    hotLooks: readonly AvatarEditorOutfit[] = $state.raw([]);
    hotLooksLoaded = $state(false);
    effects: readonly AvatarEditorEffect[] = $state.raw([]);
    effectsLoaded = $state(false);
    private effectNow = $state(Date.now());
    private readonly effectTimers = new TimerBag();
    private tickingEffects = false;
    selectedEffect = $state(-1);
    activeEffect = $state(-1);
    effectChanged = $state(false);
    selectedNft: AvatarEditorNft | undefined = $state.raw(undefined);
    currentTokenId = $state('');
    fallback: AvatarEditorOutfit | undefined = $state.raw(undefined);
    rollback: AvatarEditorOutfit | undefined = $state.raw(undefined);
    status = $state('');
    private openingFigure = '';
    readonly figure = $derived(serializeEditorFigure(this.parts));
    readonly type = $derived(
        figureData.data.setTypes?.find(type => type.type === this.partType),
    );
    readonly sets = $derived(
        editorSets(
            this.type,
            this.gender,
            this.owned,
            user.clubLevel,
            config.values['avatareditor.show.clubitems.dimmed'] !== false,
            config.values['avatareditor.show.clubitems.first'] === true,
        ),
    );
    readonly colors = $derived(editorColors(figureData.data, this.type));
    readonly currentPart = $derived(this.parts[this.partType]);
    readonly colorLayers = $derived(
        editorColorLayers(this.sets.find(set => set.id === this.currentPart?.id)),
    );
    readonly removable = $derived(
        !!this.type && !mandatoryEditorPart(this.type, this.gender, user.clubLevel),
    );
    readonly slotCount = $derived(
        Math.max(
            1,
            Math.min(100, config.getNumber('avatareditor.wardrobe.slots') ?? 10),
        ),
    );

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    reset(): void {
        this.category = AvatarEditorCategory.Generic;
        this.partType = 'hd';
        this.gender = AvatarGenderType.Male;
        this.parts = {};
        this.direction = 4;
        this.wardrobeOpen = false;
        this.wardrobe = {};
        this.wardrobeLoaded = false;
        this.nfts = [];
        this.nftsLoaded = false;
        this.hotLooks = [];
        this.hotLooksLoaded = false;
        this.effectTimers.disposeAll();
        this.tickingEffects = false;
        this.effects = [];
        this.effectsLoaded = false;
        this.selectedEffect = -1;
        this.activeEffect = -1;
        this.effectChanged = false;
        this.selectedNft = undefined;
        this.currentTokenId = '';
        this.fallback = undefined;
        this.rollback = undefined;
        this.status = '';
        this.openingFigure = '';
    }

    begin(): void {
        this.loadOutfit({ figure: user.figure, gender: user.gender });
        this.openingFigure = this.figure;
        this.selectedEffect = this.activeEffect;
        this.effectChanged = false;
        this.status = '';
        this.wardrobeLoaded = false;
        this.nftsLoaded = false;
        this.hotLooksLoaded = false;
        socket.send(new GetWardrobeComposer({}));
        socket.send(new GetHotLooksComposer({ count: 20 }));
        socket.send(new GetUserNftWardrobeComposer({}));
        socket.send(new GetSelectedNftWardrobeOutfitComposer({}));
    }

    loadOutfit(outfit: AvatarEditorOutfit): void {
        this.gender = outfit.gender;
        this.parts = parseEditorFigure(outfit.figure);
        this.selectedNft = undefined;
    }

    selectCategory(category: AvatarEditorCategory): void {
        if (category === AvatarEditorCategory.Wardrobe) {
            this.wardrobeOpen = !this.wardrobeOpen;
            return;
        }
        if (category !== AvatarEditorCategory.Nfts && this.selectedNft) {
            if (this.rollback) this.loadOutfit(this.rollback);
            this.selectedNft = undefined;
        }
        this.category = category;
        this.partType =
            avatarEditorCategories.find(entry => entry.id === category)?.parts[0] ?? '';
        if (category === AvatarEditorCategory.Nfts) {
            const nft = this.nfts.find(
                outfit => outfit.tokenId === this.currentTokenId,
            );
            if (nft) this.selectNft(nft.id);
        }
    }

    selectGender(gender: AvatarGenderType): void {
        if (this.selectedNft) return;
        this.gender = gender;
        this.parts = normalizeEditorFigure(
            this.parts,
            figureData.data,
            gender,
            this.owned,
            user.clubLevel,
        );
    }

    selectPartType(partType: string): void {
        const category = avatarEditorCategories.find(
            category => category.id === this.category,
        );
        if (category?.parts.some(part => part === partType)) this.partType = partType;
    }

    selectPart(id: number): void {
        if (this.selectedNft) return;
        if (id < 0 && this.removable) {
            const parts = { ...this.parts };
            delete parts[this.partType];
            this.parts = parts;
            return;
        }
        const set = this.sets.find(set => set.id === id);
        if (!set || (set.club ?? 0) > user.clubLevel) return;
        const colors = Array.from(
            { length: editorColorLayers(set) },
            (_, layer) =>
                this.colors.find(
                    color =>
                        color.id === this.currentPart?.colors[layer] &&
                        (color.club ?? 0) <= user.clubLevel,
                )?.id ??
                this.colors.find(color => (color.club ?? 0) <= user.clubLevel)?.id ??
                0,
        );
        this.parts = { ...this.parts, [this.partType]: { id, colors } };
    }

    selectColor(id: number, layer: number): void {
        const color = this.colors.find(color => color.id === id);
        if (
            !this.currentPart ||
            !color ||
            (color.club ?? 0) > user.clubLevel ||
            layer < 0 ||
            layer >= this.colorLayers ||
            this.selectedNft
        )
            return;
        const colors = [...this.currentPart.colors];
        colors[layer] = id;
        this.parts = {
            ...this.parts,
            [this.partType]: { ...this.currentPart, colors },
        };
    }

    readonly thumbnailColors = $derived(
        [0, 1].map(
            layer => this.currentPart?.colors[layer] ?? this.colors.at(0)?.id ?? 0,
        ),
    );

    rotate(): void {
        this.direction = (this.direction + 1) % 8;
    }

    openEffectsShop(): void {
        catalogNavigation.open(
            config.getString('avatareditor.effects.buy.button.catalog.page.name'),
        );
    }
    slotEnabled(slot: number): boolean {
        return (
            Number.isInteger(slot) &&
            slot > 0 &&
            slot <= this.slotCount &&
            user.clubLevel >= (slot <= 5 ? 1 : 2)
        );
    }
    saveSlot(slot: number): void {
        if (
            !this.slotEnabled(slot) ||
            !this.figure ||
            this.selectedNft ||
            socket.phase !== 'ready'
        )
            return;
        const parts = normalizeEditorFigure(
            this.parts,
            figureData.data,
            this.gender,
            this.owned,
            user.clubLevel,
        );
        const outfit = { figure: serializeEditorFigure(parts), gender: this.gender };
        socket.send(new SaveWardrobeOutfitComposer({ slotId: slot, ...outfit }));
        this.wardrobe = { ...this.wardrobe, [slot]: outfit };
    }
    wearSlot(slot: number): void {
        const outfit = this.wardrobe[slot];
        if (outfit && this.slotEnabled(slot)) this.loadOutfit(outfit);
    }
    setWardrobe(outfits: { slotId: number; figure: string; gender: string }[]): void {
        this.wardrobe = Object.fromEntries(
            outfits.map(outfit => [
                outfit.slotId,
                { figure: outfit.figure, gender: editorGender(outfit.gender) },
            ]),
        );
        this.wardrobeLoaded = true;
    }
    setOwned(ids: readonly number[]): void {
        clothing.setOwned(ids);
    }
    setNfts(outfits: readonly AvatarEditorNft[]): void {
        this.nfts = Object.values(
            Object.fromEntries(outfits.map(outfit => [outfit.id, outfit])),
        );
        this.nftsLoaded = true;
    }
    setHotLooks(outfits: readonly AvatarEditorOutfit[]): void {
        this.hotLooks = [...outfits];
        this.hotLooksLoaded = true;
    }
    setNftSelection(tokenId: string, fallback: AvatarEditorOutfit): void {
        this.currentTokenId = tokenId;
        this.fallback = fallback;
        if (
            tokenId &&
            this.category !== AvatarEditorCategory.Nfts &&
            fallback.figure &&
            this.figure === this.openingFigure
        )
            this.loadOutfit(fallback);
    }
    selectNft(id: string): void {
        const outfit = this.nfts.find(outfit => outfit.id === id);
        if (!outfit?.figure) return;
        if (!this.selectedNft)
            this.rollback = { figure: this.figure, gender: this.gender };
        this.gender = outfit.gender;
        this.parts = parseEditorFigure(outfit.figure);
        this.selectedNft = outfit;
    }
    setEffects(effects: readonly AvatarEditorEffect[]): void {
        this.effects = Object.values(
            Object.fromEntries(effects.map(effect => [effect.id, effect])),
        );
        this.effectsLoaded = true;
        this.updateEffectClock();
        if (!this.effects.some(effect => effect.id === this.activeEffect))
            this.activeEffect = -1;
        if (!this.effects.some(effect => effect.id === this.selectedEffect))
            this.selectedEffect = -1;
    }
    remainingEffectSeconds(effect: AvatarEditorEffect): number {
        if (effect.secondsLeft < 0) return effect.inactiveCount * effect.duration;
        const elapsed = Math.max(
            0,
            Math.floor((this.effectNow - effect.receivedAt) / 1000),
        );
        return Math.max(0, effect.secondsLeft - elapsed);
    }
    private updateEffectClock(): void {
        this.effectNow = Date.now();
        for (const effect of this.effects) {
            if (
                !effect.isPermanent &&
                effect.secondsLeft >= 0 &&
                this.remainingEffectSeconds(effect) === 0
            )
                this.expireEffect(effect.id);
        }
        const running = this.effects.some(
            effect => !effect.isPermanent && effect.secondsLeft >= 0,
        );
        if (running && !this.tickingEffects)
            this.effectTimers.interval(() => this.updateEffectClock(), 1000);
        if (!running && this.tickingEffects) this.effectTimers.disposeAll();
        this.tickingEffects = running;
    }
    addEffect(id: number, duration: number, isPermanent: boolean): void {
        const existing = this.effects.find(effect => effect.id === id);
        this.effects = existing
            ? this.effects.map(effect =>
                  effect.id === id
                      ? { ...effect, inactiveCount: effect.inactiveCount + 1 }
                      : effect,
              )
            : [
                  ...this.effects,
                  {
                      id,
                      subType: 0,
                      duration,
                      inactiveCount: 1,
                      secondsLeft: -1,
                      isPermanent,
                      receivedAt: Date.now(),
                  },
              ];
    }
    activateEffect(id: number): void {
        this.effects = this.effects.map(effect =>
            effect.id === id && !effect.isPermanent && effect.secondsLeft < 0
                ? {
                      ...effect,
                      secondsLeft: effect.duration,
                      inactiveCount: Math.max(0, effect.inactiveCount - 1),
                      receivedAt: Date.now(),
                  }
                : effect,
        );
        this.updateEffectClock();
    }
    expireEffect(id: number): void {
        this.effects = this.effects.flatMap(effect =>
            effect.id !== id
                ? [effect]
                : effect.inactiveCount > 0
                  ? [{ ...effect, secondsLeft: -1 }]
                  : [],
        );
        if (this.activeEffect === id) this.activeEffect = -1;
        if (this.selectedEffect === id) this.selectedEffect = -1;
    }
    setActiveEffect(id: number): void {
        this.activeEffect = id;
        if (!this.effectChanged) this.selectedEffect = id;
    }
    selectEffect(id: number): void {
        if (id !== -1 && !this.effects.some(effect => effect.id === id)) return;
        this.selectedEffect = id;
        this.effectChanged = true;
    }
    save(): void {
        if (socket.phase !== 'ready' || !this.figure || user.info.accountSafetyLocked)
            return;
        if (
            this.selectedNft &&
            !this.nfts.some(outfit => outfit.id === this.selectedNft?.id)
        )
            return;
        if (this.selectedNft)
            socket.send(new SaveUserNftWardrobeComposer({ id: this.selectedNft.id }));
        else {
            const normalized = normalizeEditorFigure(
                this.parts,
                figureData.data,
                this.gender,
                this.owned,
                user.clubLevel,
            );
            if (!Object.keys(normalized).length) return;
            if (!sameEditorFigure(normalized, this.parts)) {
                this.parts = normalized;
                this.status =
                    'Unavailable clothing was removed. Review your look and save again.';
                return;
            }
            socket.send(
                new UpdateFigureDataComposer({
                    figure: this.figure,
                    gender: this.gender,
                }),
            );
        }
        if (this.effectChanged) {
            const effect = this.effects.find(
                effect => effect.id === this.selectedEffect,
            );
            if (effect && !effect.isPermanent && effect.secondsLeft < 0)
                socket.send(new AvatarEffectActivatedComposer({ effectId: effect.id }));
            socket.send(
                new AvatarEffectSelectedComposer({ effectId: this.selectedEffect }),
            );
        }
        windows.hide('avatarEditor');
    }
}
export const avatarEditor = new AvatarEditorState();
