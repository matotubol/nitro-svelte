import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'bun:test';
import { generateRoomTools } from '../importRoomTools';

const source = readFileSync(
    new URL('../sources/roomTools.xml', import.meta.url),
    'utf8',
);
describe('room tools XML import', () => {
    it('keeps the checked-in layout in sync with its original source', () => {
        const generated = readFileSync(
            new URL(
                '../../../src/features/room/tools/roomToolsLayout.generated.ts',
                import.meta.url,
            ),
            'utf8',
        );
        expect(generateRoomTools(source)).toBe(generated.replace(/\r\n/g, '\n'));
    });
    it('rejects an unrelated layout, missing rows and entity declarations', () => {
        expect(() =>
            generateRoomTools(
                source.replace('name="room_tools_toolbar"', 'name="other"'),
            ),
        ).toThrow();
        expect(() =>
            generateRoomTools(source.replace('name="button_share"', 'name="other"')),
        ).toThrow();
        expect(() => generateRoomTools('<!DOCTYPE layout>' + source)).toThrow();
    });
});
