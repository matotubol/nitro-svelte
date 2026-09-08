import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

type Element = {
    name?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    children?: Record<string, Element | Element[]>;
};
export function generateTrading(xml: string): string {
    if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml) || XMLValidator.validate(xml) !== true)
        throw new Error('Invalid trading XML');
    const document = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: '',
        parseAttributeValue: true,
    }).parse(xml);
    if (document.layout?.name !== 'inventory_trading')
        throw new Error('Expected inventory_trading');
    const root: Element = document.layout.window.container;
    const regions: Record<
        string,
        { x: number; y: number; width: number; height: number }
    > = {};
    const names = [
        'trade_container',
        'offers_0',
        'offers_1',
        'item_grid_0',
        'item_grid_1',
        'silver_container',
        'button_container',
        'button_accept',
        'button_cancel',
    ];
    function visit(node: Element): void {
        if (node.name && names.includes(node.name)) {
            const { x, y, width, height } = node;
            if (
                ![x, y, width, height].every(Number.isFinite) ||
                width < 0 ||
                height < 0
            )
                throw new Error('Invalid trading geometry');
            regions[node.name] = { x, y, width, height };
        }
        Object.values(node.children ?? {})
            .flat()
            .forEach(visit);
    }
    visit(root);
    if (names.some(name => !regions[name])) throw new Error('Missing trading region');
    return (
        '// Generated from scripts/layouts/sources/trading.xml.\nexport const tradingLayout = ' +
        JSON.stringify({ width: root.width, regions }, null, 4) +
        ' as const;\n'
    );
}

if (import.meta.main) {
    const text = generateTrading(
        await readFile(new URL('./sources/trading.xml', import.meta.url), 'utf8'),
    );
    const directory = new URL(
        '../../src/features/room/trading/layouts/',
        import.meta.url,
    );
    const target = new URL('tradingLayout.ts', directory);
    if (process.argv.includes('--check')) {
        if ((await readFile(target, 'utf8')).replace(/\r\n/g, '\n') !== text)
            throw new Error('Trading XML output is stale');
    } else {
        await mkdir(directory, { recursive: true });
        await writeFile(target, text);
    }
}
