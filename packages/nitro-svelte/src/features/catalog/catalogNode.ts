import type { ICatalogNode } from '@nitrodevco/nitro-api';

/*
 * One page in the catalog's navigation tree. App-local by contract: ICatalogNode is a
 * wire shape carrying four mutable view flags (`depth`, `parent`, `isOpen`, `isActive`)
 * that the flash client wrote back into the packet. Here the tree is immutable and which
 * branch is open or active is state — a node cannot disagree with the window it is in.
 */
export type CatalogNode = {
    /*
     * Identity for the open/active sets. Not the page id: folder nodes all carry -1, and
     * two of them would collide. The key is the node's index path from the root, so it
     * also spells out the ancestry the path walk needs.
     */
    readonly key: string;
    readonly visible: boolean;
    readonly pageId: number;
    readonly pageName: string;
    /** the hotel's caption; flash falls back to the page name when it is empty */
    readonly title: string;
    readonly iconId: number;
    readonly depth: number;
    readonly offerIds: readonly number[];
    readonly children: readonly CatalogNode[];
};

/** The whole index, plus the lookups every navigation action needs. */
export type CatalogTree = {
    /** the root's own children: the tab strip. The root node itself is never rendered. */
    readonly topLevel: readonly CatalogNode[];
    readonly byKey: ReadonlyMap<string, CatalogNode>;
    readonly byPageId: ReadonlyMap<number, CatalogNode>;
    readonly byPageName: ReadonlyMap<string, CatalogNode>;
    readonly byOfferId: ReadonlyMap<number, readonly CatalogNode[]>;
};

const toNode = (source: ICatalogNode, key: string, depth: number): CatalogNode => ({
    key,
    visible: source.visible,
    pageId: source.pageId,
    pageName: source.pageName,
    title: source.localization.length ? source.localization : source.pageName,
    iconId: source.icon,
    depth,
    offerIds: [...source.offerIds],
    children: source.children.map((child, index) =>
        toNode(child, `${key}.${index}`, depth + 1),
    ),
});

/*
 * The seam: called by the handler, never by a view. Nitro-react re-walks the tree on
 * every lookup (`getNodeByPageId` and friends recurse per call); the index arrives once,
 * so the lookups are built once with it. Pre-order, first match wins — the same node a
 * depth-first search would have returned.
 */
export const buildCatalogTree = (root: ICatalogNode): CatalogTree => {
    const topLevel = root.children.map((child, index) => toNode(child, `${index}`, 0));

    const byKey = new Map<string, CatalogNode>();
    const byPageId = new Map<number, CatalogNode>();
    const byPageName = new Map<string, CatalogNode>();
    const byOfferId = new Map<number, CatalogNode[]>();

    const index = (node: CatalogNode): void => {
        byKey.set(node.key, node);

        if (node.pageId > -1 && !byPageId.has(node.pageId))
            byPageId.set(node.pageId, node);

        if (!byPageName.has(node.pageName)) byPageName.set(node.pageName, node);

        for (const offerId of node.offerIds) {
            const nodes = byOfferId.get(offerId);

            if (nodes) nodes.push(node);
            else byOfferId.set(offerId, [node]);
        }

        for (const child of node.children) index(child);
    };

    for (const node of topLevel) index(node);

    return { topLevel, byKey, byPageId, byPageName, byOfferId };
};

/** The trail from the node's top-level tab down to the node itself, tab first. */
export const catalogNodePath = (
    tree: CatalogTree,
    node: CatalogNode,
): CatalogNode[] => {
    const segments = node.key.split('.');
    const path: CatalogNode[] = [];

    for (let depth = 1; depth <= segments.length; depth++) {
        const ancestor = tree.byKey.get(segments.slice(0, depth).join('.'));

        if (ancestor) path.push(ancestor);
    }

    return path;
};

/** CatalogNavigator.getPathToNodeWithLayout: visible, depth-first, packet order. */
export const firstCatalogPage = (
    nodes: readonly CatalogNode[],
): CatalogNode | undefined => {
    for (const node of nodes) {
        if (!node.visible) continue;
        if (node.pageId >= 0) return node;
        const descendant = firstCatalogPage(node.children);
        if (descendant) return descendant;
    }
    return undefined;
};

/** Section selection prefers its descendants; a leaf section can itself be a page. */
export const catalogSectionPage = (node: CatalogNode): CatalogNode | undefined =>
    firstCatalogPage(node.children) ?? (node.pageId >= 0 ? node : undefined);
