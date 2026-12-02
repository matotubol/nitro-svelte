import { expect, it } from 'vitest';
import {
    IncomingHeader,
    PerkAllowancesMessage,
    WiredPermissionsMessage,
} from '@nitrodevco/nitro-packets';
import { incomingHeaderOf } from '#base/runtime/net/packetRegistry';
import {
    decodePackets,
    encodePacket,
    type WireValue,
} from '#base/runtime/net/wireCodec';

const packet = (header: number, fields: WireValue[]) =>
    decodePackets(encodePacket(header, fields)).wrappers[0];

it('reads the complete counted perk list, including denied perks', () => {
    expect(incomingHeaderOf(PerkAllowancesMessage)).toBe(
        IncomingHeader.PerkAllowancesMessage,
    );
    const wrapper = packet(IncomingHeader.PerkAllowancesMessage, [
        2,
        'CAMERA',
        '',
        true,
        'USE_GUIDE_TOOL',
        'unavailable',
        false,
    ]);
    expect(new PerkAllowancesMessage().parse(wrapper).perks).toEqual([
        { code: 'CAMERA', errorMessage: '', allowed: true },
        { code: 'USE_GUIDE_TOOL', errorMessage: 'unavailable', allowed: false },
    ]);
    expect(wrapper.bytesAvailable).toBe(false);
    for (const fields of [[-1], [1], [1, 'CAMERA', '']]) {
        expect(() =>
            new PerkAllowancesMessage().parse(
                packet(IncomingHeader.PerkAllowancesMessage, fields),
            ),
        ).toThrow();
    }
});

it('reads WIRED modify and read permissions in wire order', () => {
    expect(incomingHeaderOf(WiredPermissionsMessage)).toBe(
        IncomingHeader.WiredPermissionsMessage,
    );
    const wrapper = packet(IncomingHeader.WiredPermissionsMessage, [false, true]);
    expect(new WiredPermissionsMessage().parse(wrapper)).toEqual({
        canModify: false,
        canRead: true,
    });
    expect(wrapper.bytesAvailable).toBe(false);
    expect(() =>
        new WiredPermissionsMessage().parse(
            packet(IncomingHeader.WiredPermissionsMessage, [true]),
        ),
    ).toThrow();
});
