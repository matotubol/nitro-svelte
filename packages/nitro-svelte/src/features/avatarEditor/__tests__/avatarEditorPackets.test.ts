import { BinaryReader, BinaryWriter, EvaWireDataWrapper } from '@nitrodevco/nitro-api';
import {
    AvatarEffectsMessage,
    HotLooksMessage,
    SaveUserNftWardrobeComposer,
    UserNftWardrobeMessage,
    UserNftWardrobeSelectionMessage,
} from '@nitrodevco/nitro-packets';
import { describe, expect, it } from 'vitest';
import { incomingHeaderOf } from '#base/runtime/net/packetRegistry';
const wrapper = (values: (number | string | boolean)[]) => {
    const writer = new BinaryWriter();
    for (const value of values) {
        if (typeof value === 'string') writer.writeString(value, true);
        else if (typeof value === 'boolean') writer.writeByte(value ? 1 : 0);
        else writer.writeInt(value);
    }
    return new EvaWireDataWrapper(0, new BinaryReader(writer.getBuffer()));
};
describe('avatar editor wire contracts', () => {
    it('registers every new response parser with the socket', () => {
        for (const packet of [
            HotLooksMessage,
            UserNftWardrobeMessage,
            UserNftWardrobeSelectionMessage,
        ])
            expect(incomingHeaderOf(packet)).toBeTypeOf('number');
    });
    it('decodes NFT identity, figure, gender, token and contract in AS3 order', () => {
        expect(
            new UserNftWardrobeMessage().parse(
                wrapper([1, 'id', 'hd-180-1', 'M', '123', 'habbo-avatar']),
            ),
        ).toEqual({
            nftAvatars: [
                {
                    id: 'id',
                    figure: 'hd-180-1',
                    gender: 'M',
                    tokenId: '123',
                    contractKey: 'habbo-avatar',
                },
            ],
        });
        expect(new SaveUserNftWardrobeComposer({ id: 'id' }).compose()).toEqual(['id']);
    });
    it('decodes selected NFT fallback and hot looks', () => {
        expect(
            new UserNftWardrobeSelectionMessage().parse(
                wrapper(['123', 'hd-180-1', 'M']),
            ),
        ).toEqual({
            currentTokenId: '123',
            fallbackFigure: 'hd-180-1',
            fallbackGender: 'M',
        });
        expect(new HotLooksMessage().parse(wrapper([1, 'F', 'hd-600-1']))).toEqual({
            hotLooks: [{ gender: 'F', figure: 'hd-600-1' }],
        });
    });
    it('decodes Turbo effect snapshots including active time and permanent flag', () => {
        expect(
            new AvatarEffectsMessage().parse(wrapper([1, 2, 0, 3600, 3, 100, true])),
        ).toEqual({
            effects: [
                {
                    type: 2,
                    subType: 0,
                    duration: 3600,
                    inactiveCount: 3,
                    secondsLeft: 100,
                    isPermanent: true,
                },
            ],
        });
    });
    it('rejects invalid inventory counts', () => {
        expect(() => new UserNftWardrobeMessage().parse(wrapper([-1]))).toThrow();
        expect(() => new AvatarEffectsMessage().parse(wrapper([10001]))).toThrow();
    });
});
