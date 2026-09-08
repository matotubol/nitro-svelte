<script lang="ts">
    import type { ICatalogNode } from '@nitrodevco/nitro-api';
    import { catalog } from '../../src/features/catalog/catalog.state.svelte';
    import { buildCatalogTree } from '../../src/features/catalog/catalogNode';
    import type { CatalogPage } from '../../src/features/catalog/catalogOffer';
    import CatalogView from '../../src/features/catalog/CatalogView.svelte';
    import { catalogNavigation } from '../../src/features/catalog/api';
    import { furniData } from '../../src/runtime/assets/furniData.state.svelte';
    import { socket } from '../../src/runtime/net/socket.svelte';
    import { windows } from '../../src/runtime/windows/windows.state.svelte';

    const node = (
        pageName: string,
        pageId = -1,
        children: ICatalogNode[] = [],
        visible = true,
    ): ICatalogNode => ({
        pageName,
        pageId,
        children,
        visible,
        localization: pageName,
        icon: 1,
        offerIds: [],
        depth: 0,
        parent: undefined,
        isOpen: false,
        isActive: false,
    });
    const tree = () =>
        buildCatalogTree(
            node('root', -1, [
                node('Shop', 90, [
                    node('Hidden', 88, [], false),
                    node('Furniture', -1, [
                        node('Seating', -1, [node('Page zero', 0)]),
                    ]),
                    node('Lamps', 2),
                ]),
                node('Pets', 3),
                node('Empty section'),
            ]),
        );
    const page = (pageId: number): CatalogPage => ({
        pageId,
        layoutCode: pageId === 3 ? 'pets' : 'default_3x3',
        imageDatas: [],
        textDatas: [
            `Fixture page ${pageId}`,
            `Page ${pageId} information. Select a product to open its room preview.`,
        ],
        offers: [],
        acceptSeasonCurrencyAsCredits: false,
    });
    let packets = $state<string[]>([]);
    let holdReply = $state(false);
    let heldId: number | undefined;
    socket.send = packet => {
        const payload = packet.compose();
        packets = [
            ...packets.slice(-7),
            `${packet.constructor.name}: ${JSON.stringify(payload)}`,
        ];
        if (packet.constructor.name === 'GetCatalogPageComposer') {
            const id = Number(payload[0]);
            if (holdReply) heldId = id;
            else catalog.setPage(page(id), -1);
        }
        return true;
    };
    furniData.isReady = true;
    catalog.setTree(tree());
    windows.show('catalog');

    const refresh = () => {
        catalog.invalidateIndex();
        catalog.setTree(tree());
    };
</script>

<main class="min-h-screen bg-[#34505c] p-3 font-sans text-white">
    <div class="flex max-w-[1000px] flex-wrap gap-2 text-xs">
        <button onclick={() => catalog.openPageByName('Shop')}
            >Direct section page</button
        >
        <button onclick={() => catalogNavigation.open('Page zero')}
            >Named page zero</button
        >
        <button onclick={refresh}>Simulate republish</button>
        <button onclick={() => windows.show('catalog')}>Reopen catalog</button>
        <label
            ><input type="checkbox" bind:checked={holdReply} /> Hold page replies</label
        >
        <button
            onclick={() => {
                if (heldId !== undefined) catalog.setPage(page(heldId), -1);
            }}>Deliver held reply</button
        >
    </div>
    <aside
        class="absolute top-20 left-[780px] max-w-[450px] text-xs whitespace-pre-wrap"
    >
        <p>Isolated fixture: no socket connection or purchases.</p>
        <p>Trail: {catalog.activePath.map(entry => entry.title).join(' / ')}</p>
        <p>
            Content: {catalog.activePage?.pageId ?? 'none'}; busy: {String(
                catalog.isBusy,
            )}
        </p>
        <output>{packets.join('\n')}</output>
    </aside>
    {#if windows.isVisible('catalog')}<CatalogView />{/if}
</main>
