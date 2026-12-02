import { BinaryReader, BinaryWriter, EvaWireDataWrapper } from '@nitrodevco/nitro-api';
import {
    ClubGiftInfoEventMessage,
    ClubGiftSelectedEventMessage,
    IncomingHeader,
    GiftWrappingConfigurationEventMessage,
    SelectClubGiftComposer,
} from '@nitrodevco/nitro-packets';
import { expect, it } from 'vitest';

function wrap(header: number, writer: BinaryWriter) {
    return new EvaWireDataWrapper(header, new BinaryReader(writer.getBuffer()));
}

function sofa(writer: BinaryWriter) {
    writer.writeString('s', true);
    writer.writeInt(267);
    writer.writeString('', true);
    writer.writeInt(1);
    writer.writeByte(0);
}

it('preserves the gift badge, one-day requirement and period used to claim the choice', () => {
    const w = new BinaryWriter();
    w.writeInt(1).writeInt(0).writeInt(1);
    w.writeInt(17).writeString('club_sofa', true).writeByte(0);
    w.writeInt(0).writeInt(0).writeInt(-1).writeInt(0).writeByte(0).writeInt(1);
    sofa(w);
    w.writeInt(0).writeByte(0).writeByte(0).writeString('', true);
    w.writeInt(1).writeInt(17).writeByte(1).writeInt(31).writeByte(0);
    w.writeInt(30).writeInt(1);
    const packet = wrap(IncomingHeader.ClubGiftInfoMessage, w);
    const shelf = new ClubGiftInfoEventMessage().parse(packet);
    expect(packet.bytesAvailable).toBe(false);
    expect(shelf.gifts).toEqual([
        { offerId: 17, vip: true, daysRequired: 31, selectable: false },
    ]);
    expect(shelf.gifts[0].daysRequired - shelf.daysUsed).toBe(1);
    expect(shelf.offers[0].products[0].spriteId).toBe(267);
    expect(
        new SelectClubGiftComposer({
            productCode: shelf.offers[0].localizationId,
            claimNumber: shelf.nextClaim,
        }).compose(),
    ).toEqual(['club_sofa', 1]);
});

it('distinguishes an acknowledged furniture grant from a refused claim', () => {
    for (const granted of [false, true]) {
        const w = new BinaryWriter();
        w.writeString('club_sofa', true).writeInt(granted ? 1 : 0);
        if (granted) sofa(w);
        w.writeInt(4);
        const packet = wrap(IncomingHeader.ClubGiftSelectedMessage, w);
        expect(new ClubGiftSelectedEventMessage().parse(packet)).toEqual({
            code: 'club_sofa',
            claimNumber: 4,
            granted,
        });
        expect(packet.bytesAvailable).toBe(false);
    }
});

it('rejects a shelf missing the eligibility record for its offer', () => {
    const w = new BinaryWriter();
    w.writeInt(0).writeInt(0).writeInt(0).writeInt(1);
    expect(() =>
        new ClubGiftInfoEventMessage().parse(
            wrap(IncomingHeader.ClubGiftInfoMessage, w),
        ),
    ).toThrow('selection count');
});
it('decodes the four independent wrapping lists in server order', () => {
    const w = new BinaryWriter();
    w.writeByte(1).writeInt(0);
    for (const n of [2, 3372, 3373, 1, 0, 2, 1, 2, 0]) w.writeInt(n);
    const packet = wrap(1080, w);
    expect(new GiftWrappingConfigurationEventMessage().parse(packet)).toEqual({
        enabled: true,
        price: 0,
        wrappingSprites: [3372, 3373],
        boxes: [0],
        ribbons: [1, 2],
        defaultSprites: [],
    });
    expect(packet.bytesAvailable).toBe(false);
    const bad = new BinaryWriter();
    bad.writeByte(1).writeInt(0).writeInt(-1);
    expect(() =>
        new GiftWrappingConfigurationEventMessage().parse(wrap(1080, bad)),
    ).toThrow('choice count');
});
