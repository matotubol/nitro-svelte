import type { ICatalogNode } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { buildCatalogTree, catalogNodePath } from '../catalogNode';
import { searchCatalogIndex } from '../catalogSearch';
import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';

/*
 * The wire node carries four mutable view flags the flash client wrote back into the
 * packet. They are supplied here because the parser has to read past them, and asserted
 * nowhere because the built tree must not have them.
 */
const wireNode = (
    pageName: string,
    overrides: Partial<ICatalogNode> = {},
): ICatalogNode => ({
    depth: 0,
    parent: undefined,
    isOpen: false,
    isActive: false,
    visible: true,
    icon: 1,
    pageId: -1,
    pageName,
    localization: '',
    offerIds: [],
    children: [],
    ...overrides,
});

const root = wireNode('root', {
    children: [
        wireNode('furniture', {
            pageId: 10,
            localization: 'Furniture',
            children: [
                wireNode('sofas', { pageId: 11, offerIds: [100, 101] }),
                wireNode('secret', { pageId: 12, visible: false, offerIds: [102] }),
            ],
        }),
        wireNode('pets', { pageId: 20, offerIds: [100] }),
    ],
});

describe('catalog index tree', () => {
    it('drops the root and keys every node by its index path', () => {
        const tree = buildCatalogTree(root);

        expect(tree.topLevel.map(node => node.pageName)).toEqual(['furniture', 'pets']);
        expect(tree.topLevel[0].key).toBe('0');
        expect(tree.topLevel[0].children[1].key).toBe('0.1');
        expect(tree.byKey.get('0.0')?.pageName).toBe('sofas');
    });

    it('numbers depth from the tab, not from the root', () => {
        const tree = buildCatalogTree(root);

        expect(tree.topLevel[0].depth).toBe(0);
        expect(tree.topLevel[0].children[0].depth).toBe(1);
    });

    it('falls back to the page name when the hotel left the caption empty', () => {
        const tree = buildCatalogTree(root);

        expect(tree.topLevel[0].title).toBe('Furniture');
        expect(tree.topLevel[1].title).toBe('pets');
    });

    it('indexes hidden pages too — they are reachable by id, just not listed', () => {
        const tree = buildCatalogTree(root);

        expect(tree.byPageId.get(12)?.pageName).toBe('secret');
        expect(tree.byPageName.get('secret')?.visible).toBe(false);
    });

    it('maps an offer to every page that sells it', () => {
        const tree = buildCatalogTree(root);

        expect(tree.byOfferId.get(100)?.map(node => node.pageName)).toEqual([
            'sofas',
            'pets',
        ]);
        expect(tree.byOfferId.get(999)).toBeUndefined();
    });

    it('copies the wire offer id list rather than aliasing it', () => {
        const source = wireNode('root', {
            children: [wireNode('deals', { pageId: 30, offerIds: [1, 2] })],
        });
        const tree = buildCatalogTree(source);

        source.children[0].offerIds.push(3);

        expect(tree.topLevel[0].offerIds).toEqual([1, 2]);
    });

    it('walks a node back up to its tab, tab first', () => {
        const tree = buildCatalogTree(root);
        const sofas = tree.byPageName.get('sofas');

        expect(sofas).toBeDefined();
        expect(catalogNodePath(tree, sofas!).map(node => node.pageName)).toEqual([
            'furniture',
            'sofas',
        ]);
    });

    it('gives a tab a path of just itself', () => {
        const tree = buildCatalogTree(root);

        expect(catalogNodePath(tree, tree.topLevel[1]).map(node => node.key)).toEqual([
            '1',
        ]);
    });
});

describe('catalog index search', () => {
    it('normalizes separators and includes visible descendants of matching categories', () => {
        const tree = buildCatalogTree(root);
        const result = searchCatalogIndex(tree, {
            scope: 'catalog',
            text: 'Furni-ture',
        });
        expect(result.kind).toBe('pages');
        if (result.kind === 'pages')
            expect(result.nodes.map(node => node.pageId)).toEqual([10, 11]);
    });

    it('includes page zero and excludes hidden ancestor paths', () => {
        const tree = buildCatalogTree(
            wireNode('root', {
                children: [
                    wireNode('zero', { pageId: 0 }),
                    wireNode('hidden', {
                        visible: false,
                        children: [wireNode('zero-hidden', { pageId: 1 })],
                    }),
                ],
            }),
        );
        expect(
            searchCatalogIndex(tree, { scope: 'catalog', text: 'zero' }),
        ).toMatchObject({ kind: 'pages', nodes: [{ pageId: 0 }] });
    });

    it('reports unavailable global product filters rather than incomplete results', () => {
        expect(
            searchCatalogIndex(buildCatalogTree(root), {
                scope: 'catalog',
                text: '',
                filters: { productTypes: [FurnitureTypeEnum.Floor] },
            }),
        ).toEqual({ kind: 'unavailable', reason: 'product-index-required' });
    });
});
