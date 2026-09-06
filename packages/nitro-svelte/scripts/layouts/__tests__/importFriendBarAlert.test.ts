import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { generateFriendBarAlert } from '../importFriendBarAlert';

const xml = readFileSync(
    new URL('../sources/friendBarAlert.xml', import.meta.url),
    'utf8',
);
describe('friend bar notification XML', () => {
    it('retains frame/content metrics and centers the sole surviving OK button', () => {
        const output = generateFriendBarAlert(xml);
        expect(output).toContain('"width": 278');
        expect(output).toContain('"height": 141');
        expect(output).toContain('"tint": "#418db0"');
        expect(output).toContain('"x": 33');
        expect(output).toContain('"y": 39');
        expect(output).toContain('"x": 114');
        expect(output).toContain('"y": 106');
    });
    it('rejects missing controls and incompatible source layout behavior', () => {
        expect(() =>
            generateFriendBarAlert(xml.replace('_alert_button_ok', 'missing')),
        ).toThrow();
        expect(() =>
            generateFriendBarAlert(xml.replace('params="787664"', 'params="0"')),
        ).toThrow();
        expect(() => generateFriendBarAlert('<layout')).toThrow();
    });
});
