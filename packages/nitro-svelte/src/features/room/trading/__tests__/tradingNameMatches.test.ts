import { describe, expect, it } from 'vitest';

import { matchingTradeNames } from '../tradingNameMatches';

describe('trade name matches', () => {
    it('matches Unicode lookalikes and ignores exact matches and duplicate candidates', () => {
        expect(
            matchingTradeNames('Mona', [
                'Mona',
                'M0na',
                'M0na',
                'Möna',
                'Mona*',
                'Monah',
            ]),
        ).toEqual(['M0na', 'Möna']);
    });

    it('shares the punctuation budget across both names and limits case differences', () => {
        expect(
            matchingTradeNames('R.obert', [
                'Ro:bert',
                'Ro:b.ert',
                'r.oBert',
                'r.OBert',
            ]),
        ).toEqual(['Ro:bert', 'r.oBert']);
    });
});
