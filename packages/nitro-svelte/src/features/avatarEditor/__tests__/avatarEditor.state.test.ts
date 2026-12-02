import { AvatarFigurePartType, AvatarGenderType } from '@nitrodevco/nitro-api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { figureData } from '#base/runtime/assets/figureData.state.svelte';
import { user } from '#base/features/user/user.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { avatarEditor as editor } from '../avatarEditor.state.svelte';
import { AvatarEditorCategory } from '../avatarEditorCategory';

const session = vi.hoisted(() => ({ phase: 'ready', send: vi.fn() }));
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: session }));
const outfit = { figure: 'hd-180-1', gender: AvatarGenderType.Male };
beforeEach(() => {
    connectionScope.reset();
    session.send.mockClear();
    session.phase = 'ready';
    user.clubLevel = 2;
    user.setFigure(outfit.figure, outfit.gender);
    figureData.setData({
        setTypes: [
            {
                type: AvatarFigurePartType.Head,
                paletteId: 1,
                mandatory_m_0: true,
                mandatory_m_1: true,
                sets: [{ id: 180, selectable: true, colorable: true }],
            },
        ],
        palettes: [
            {
                id: 1,
                colors: [
                    { id: 1, selectable: true },
                    { id: 2, selectable: true },
                ],
            },
        ],
    });
    editor.loadOutfit(outfit);
});
describe('avatar editor actions', () => {
    it('saves ordinary figures in the existing gender/figure wire order', () => {
        editor.save();
        expect(session.send.mock.calls[0][0].compose()).toEqual(['M', 'hd-180-1']);
    });
    it('validates wardrobe permissions again when saving and wearing', () => {
        user.clubLevel = 0;
        editor.saveSlot(1);
        expect(session.send).not.toHaveBeenCalled();
        user.clubLevel = 1;
        editor.saveSlot(6);
        expect(session.send).not.toHaveBeenCalled();
        editor.saveSlot(1);
        expect(session.send.mock.calls[0][0].compose()).toEqual([1, 'hd-180-1', 'M']);
        expect(editor.wardrobe[1]).toEqual(outfit);
    });
    it('saves NFT identity, and restores the editable outfit when leaving NFTs', () => {
        editor.setNfts([{ ...outfit, id: 'nft', tokenId: '12', contractKey: 'habbo' }]);
        editor.selectNft('nft');
        editor.save();
        expect(session.send.mock.calls[0][0].compose()).toEqual(['nft']);
        editor.selectCategory(AvatarEditorCategory.Head);
        expect(editor.selectedNft).toBeUndefined();
        expect(editor.figure).toBe(outfit.figure);
    });
    it('does not overwrite edits when the NFT fallback reply arrives late', () => {
        editor.begin();
        editor.selectColor(2, 0);
        editor.setNftSelection('12', outfit);
        expect(editor.figure).toBe('hd-180-2');
    });
    it('deduplicates repeated NFT and effect snapshots', () => {
        const nft = { ...outfit, id: 'nft', tokenId: '12', contractKey: 'habbo' };
        editor.setNfts([nft, nft]);
        expect(editor.nfts).toHaveLength(1);
        editor.addEffect(1, 100, false);
        editor.setEffects([...editor.effects, ...editor.effects]);
        expect(editor.effects).toHaveLength(1);
    });
    it('extends an active board from a new snapshot and drops it at the final deadline', () => {
        vi.useFakeTimers();
        try {
            const board = {
                id: 72,
                subType: 0,
                duration: 5,
                inactiveCount: 0,
                secondsLeft: 5,
                isPermanent: false,
                receivedAt: Date.now(),
            };
            editor.setEffects([board]);
            editor.setActiveEffect(72);
            vi.advanceTimersByTime(3000);
            expect(editor.remainingEffectSeconds(editor.effects[0])).toBe(2);
            editor.setEffects([{ ...board, secondsLeft: 7, receivedAt: Date.now() }]);
            vi.advanceTimersByTime(5000);
            expect(editor.remainingEffectSeconds(editor.effects[0])).toBe(2);
            vi.advanceTimersByTime(2000);
            expect(editor.effects).toEqual([]);
            expect(editor.activeEffect).toBe(-1);
            expect(editor.selectedEffect).toBe(-1);
        } finally {
            editor.reset();
            vi.useRealTimers();
        }
    });
    it('activates an unused effect before selecting it', () => {
        editor.addEffect(1, 100, false);
        editor.selectEffect(1);
        editor.save();
        expect(
            session.send.mock.calls.map(([packet]) => packet.constructor.name),
        ).toEqual([
            'UpdateFigureDataComposer',
            'AvatarEffectActivatedComposer',
            'AvatarEffectSelectedComposer',
        ]);
    });
    it('does not send while disconnected or safety locked', () => {
        session.phase = 'closed';
        editor.save();
        expect(session.send).not.toHaveBeenCalled();
        session.phase = 'ready';
        user.setAccountSafetyLocked(true);
        editor.save();
        expect(session.send).not.toHaveBeenCalled();
    });
    it('resets account-owned inventories and drafts on reconnect', () => {
        editor.setOwned([1]);
        editor.saveSlot(1);
        editor.addEffect(2, 100, true);
        connectionScope.reset();
        expect(editor.owned).toEqual([]);
        expect(editor.wardrobe).toEqual({});
        expect(editor.effects).toEqual([]);
        expect(editor.figure).toBe('');
    });
});
