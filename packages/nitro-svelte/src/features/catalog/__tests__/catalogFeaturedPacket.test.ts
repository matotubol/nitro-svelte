import {
    BinaryReader,
    BinaryWriter,
    CatalogFrontPageItemType,
    EvaWireDataWrapper,
} from '@nitrodevco/nitro-api';
import { CatalogPageMessage, IncomingHeader } from '@nitrodevco/nitro-packets';
import { expect, it } from 'vitest';
import { toCatalogPage } from '../catalogOffer';

function frontPage(targets: readonly (string | number)[], types: readonly number[]) {
    const writer = new BinaryWriter();
    writer.writeInt(12);
    writer.writeString('NORMAL', true);
    writer.writeString('frontpage4', true);
    // image count, text count, offer count and initial offer
    for (const value of [0, 0, 0, -1]) writer.writeInt(value);
    writer.writeByte(0);
    writer.writeInt(targets.length);
    for (const [index, value] of targets.entries()) {
        writer.writeInt(index);
        writer.writeString('Featured', true);
        writer.writeString('catalogue/featured.gif', true);
        writer.writeInt(types[index]);
        if (typeof value === 'number') writer.writeInt(value);
        else writer.writeString(value, true);
        writer.writeInt(3600);
    }
    const wrapper = new EvaWireDataWrapper(
        IncomingHeader.CatalogPageMessage,
        new BinaryReader(writer.getBuffer()),
    );
    return toCatalogPage(new CatalogPageMessage().parse(wrapper).page);
}

it('preserves Turbo page, offer and in-app front-page targets and their trailing expiry', () => {
    const values = ['room_bundles', 705, 'mobile_package'];
    const types = [
        CatalogFrontPageItemType.Page,
        CatalogFrontPageItemType.ProductOffer,
        CatalogFrontPageItemType.Iap,
    ];
    const page = frontPage(values, types);
    expect(
        page.frontPageItems.map(({ type, value, expiresInSeconds }) => [
            type,
            value,
            expiresInSeconds,
        ]),
    ).toEqual(types.map((type, i) => [type, values[i], 3600]));
});
it('rejects a featured target whose wire shape is unknown', () => {
    expect(() => frontPage(['invalid'], [99])).toThrow('target type');
});
