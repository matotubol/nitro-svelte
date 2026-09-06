import { describe, expect, it } from 'vitest';

import { type LayoutDefinition, type LayoutRegion, regionStyle } from '../layout';

const layout = { width: 360, height: 460, regions: {} } satisfies LayoutDefinition;
const region: LayoutRegion = { x: 10, y: 20, width: 100, height: 30 };

describe('layout region anchors', () => {
    it('keeps the original position and dimensions by default', () => {
        expect(regionStyle(layout, region)).toBe(
            'position:absolute;left:10px;width:100px;top:20px;height:30px;',
        );
    });

    it('preserves end gaps and fixed size when the containing layout grows', () => {
        expect(
            regionStyle(layout, { ...region, horizontal: 'end', vertical: 'end' }),
        ).toBe('position:absolute;right:250px;width:100px;bottom:410px;height:30px;');
    });

    it('stretches a catalog grid between its top and footer without fixing its height', () => {
        expect(
            regionStyle(layout, {
                x: 0,
                y: 245,
                width: 360,
                height: 155,
                horizontal: 'stretch',
                vertical: 'stretch',
            }),
        ).toBe('position:absolute;left:0px;right:0px;top:245px;bottom:60px;');
    });

    it('resolves horizontal and vertical anchors independently', () => {
        expect(
            regionStyle(layout, { ...region, horizontal: 'stretch', vertical: 'end' }),
        ).toBe('position:absolute;left:10px;right:250px;bottom:410px;height:30px;');
    });

    it('allows negative coordinates and intentional overflow from XML layouts', () => {
        expect(
            regionStyle(layout, {
                x: -1,
                y: -2,
                width: 362,
                height: 464,
                horizontal: 'stretch',
                vertical: 'stretch',
            }),
        ).toBe('position:absolute;left:-1px;right:-1px;top:-2px;bottom:-2px;');
    });

    it('allows zero dimensions for empty regions', () => {
        expect(
            regionStyle({ width: 0, height: 0 }, { x: 0, y: 0, width: 0, height: 0 }),
        ).toBe('position:absolute;left:0px;width:0px;top:0px;height:0px;');
    });

    it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
        'rejects invalid design and region dimensions (%s)',
        value => {
            expect(() => regionStyle({ ...layout, width: value }, region)).toThrow(
                RangeError,
            );
            expect(() => regionStyle({ ...layout, height: value }, region)).toThrow(
                RangeError,
            );
            expect(() => regionStyle(layout, { ...region, width: value })).toThrow(
                RangeError,
            );
            expect(() => regionStyle(layout, { ...region, height: value })).toThrow(
                RangeError,
            );
        },
    );

    it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
        'rejects nonfinite region coordinates (%s)',
        value => {
            expect(() => regionStyle(layout, { ...region, x: value })).toThrow(
                RangeError,
            );
            expect(() => regionStyle(layout, { ...region, y: value })).toThrow(
                RangeError,
            );
        },
    );
});
