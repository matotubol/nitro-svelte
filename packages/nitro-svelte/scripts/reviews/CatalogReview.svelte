<script lang="ts">
    import { CatalogFrontPageItemType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
    import { catalogLayoutCodes } from '../../src/features/catalog/layouts/catalogPageLayouts';
    import { toCatalogOffer } from '../../src/features/catalog/catalogOffer';
    import type { ICatalogNode, ICatalogOffer } from '@nitrodevco/nitro-api';
    import { clubGifts } from '../../src/features/catalog/clubGifts.state.svelte';
    import { catalog } from '../../src/features/catalog/catalog.state.svelte';
    import { buildCatalogTree } from '../../src/features/catalog/catalogNode';
    import type { CatalogPage } from '../../src/features/catalog/catalogOffer';
    import FeatureHost from '../../src/app/FeatureHost.svelte';
    import PurseView from '../../src/features/user/PurseView.svelte';
    import { user } from '../../src/features/user/user.state.svelte';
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
    const reviewCodes = [...catalogLayoutCodes, 'unknown_layout'];
    const tree = () =>
        buildCatalogTree(
            node('root', -1, [
                node('Shop', 90, [
                    node('Hidden', 88, [], false),
                    node('Furniture', -1, [
                        node('Seating', -1, [node('Page zero', 0)]),
                    ]),
                    node('Lamps', 2),
                    node('habbo_club', 4),
                ]),
                node('Pets', 3),
                node(
                    'Layouts',
                    -1,
                    reviewCodes.map((code, i) => node(code, 100 + i)),
                ),
                node('Empty section'),
            ]),
        );
    const wireOffer = (
        id: number,
        name: string,
        months = 0,
        credits = 1,
    ): ICatalogOffer => ({
        id,
        localizationId: name,
        rentable: false,
        costCredits: credits,
        costCurrency: 0,
        costCurrencyType: 0,
        costSilver: 0,
        canGift: false,
        clubLevel: 0,
        canBundle: false,
        unknown1: false,
        previewImage: '',
        products: [
            {
                productType: months
                    ? FurnitureTypeEnum.HabboClub
                    : FurnitureTypeEnum.Badge,
                spriteId: months ? 2 : -1,
                extraParam: months ? '' : name,
                quantity: months || 1,
                isUnique: false,
                uniqueSize: 0,
                uniqueRemaining: 0,
            },
        ],
    });
    const offers = ['Trophy_g', 'Trophy_s', 'Cup_b']
        .map((name, i) => toCatalogOffer(wireOffer(i + 1, name)))
        .filter(offer => offer !== undefined);
    const effectPack = wireOffer(50, 'Effect pack', 0, 3);
    for (const name of ['Effect pack', 'Effect deal']) {
        furniData.productData[name] = { code: name, name, description: '' };
    }
    const effect = {
        ...effectPack.products[0],
        productType: FurnitureTypeEnum.Effect,
        spriteId: 1,
        extraParam: '',
    };
    const purchaseOffers = [
        {
            ...effectPack,
            canGift: true,
            canBundle: true,
            costCurrency: 2,
            products: [{ ...effect, quantity: 3 }],
        },
        {
            ...effectPack,
            id: 51,
            localizationId: 'Effect deal',
            products: [effect, { ...effect, spriteId: 2 }],
        },
    ]
        .map(toCatalogOffer)
        .filter(offer => offer !== undefined);
    const page = (pageId: number): CatalogPage => ({
        pageId,
        layoutCode:
            reviewCodes[pageId - 100] ??
            (pageId === 4 ? 'vip_buy' : pageId === 3 ? 'pets' : 'default_3x3'),
        imageDatas: [],
        textDatas: [
            `Fixture page ${pageId} - <font color="#b31d1d"><b>Shop information</b></font>`,
            'Page information. Select a product to preview it.',
            'Additional information about this page.',
            'More details',
        ],
        offers:
            pageId === 4 || ['club_buy', 'vip_buy'].includes(reviewCodes[pageId - 100])
                ? [
                      [1, 100],
                      [3, 250],
                      [6, 500],
                  ]
                      .map(([months, credits]) =>
                          toCatalogOffer(
                              wireOffer(40 + months, 'Habbo Club', months, credits),
                          ),
                      )
                      .filter(offer => offer !== undefined)
                : pageId === 90
                  ? [...offers, ...purchaseOffers]
                  : offers,
        frontPageItems: [
            {
                position: 0,
                itemName: 'Browse trophies',
                itemPromoImage: '',
                type: CatalogFrontPageItemType.Page,
                value: 'trophies',
                expiresInSeconds: -1,
            },
        ],
        acceptSeasonCurrencyAsCredits: false,
    });
    let packets = $state<string[]>([]);
    let holdReply = $state(false);
    let heldId: number | undefined;
    let claimed = 0;
    let claimedThroughDay = -1;
    const params = new URLSearchParams(location.search);
    const requestedDays = params.get('hcDays');
    const daysUsed =
        requestedDays !== null && /^\d{1,6}$/.test(requestedDays)
            ? Number(requestedDays)
            : params.has('lockedGift')
              ? 0
              : 1;
    function giftFixture(
        id: number,
        name: string,
        spriteId: number,
        daysRequired: number,
    ) {
        const offer = wireOffer(id, name, 0, 0);
        const products = [
            {
                ...offer.products[0],
                productType: FurnitureTypeEnum.Floor,
                spriteId,
                extraParam: '',
            },
        ];
        return { offer: { ...offer, products }, daysRequired };
    }
    const giftFixtures = [
        giftFixture(1, 'Club Sofa', 267, 1),
        giftFixture(2, 'Club Lamp', 1529, 1),
        giftFixture(3, 'Club TV', 2069, 2),
        giftFixture(4, 'Club Butler', 2075, 10),
    ];
    const unlocked = (required: number) =>
        required > claimedThroughDay && required <= daysUsed;
    const replyWithGifts = () => {
        const nextClaim = claimed + 1;
        const available = giftFixtures.some(gift => unlocked(gift.daysRequired))
            ? 1
            : 0;
        const futureDays = giftFixtures
            .map(gift => gift.daysRequired)
            .filter(day => day > daysUsed);
        clubGifts.apply({
            offers: giftFixtures.map(gift => gift.offer),
            gifts: giftFixtures.map(({ offer, daysRequired }) => ({
                offerId: offer.id,
                vip: true,
                daysRequired,
                selectable: unlocked(daysRequired),
            })),
            daysUsed,
            daysUntilNext: futureDays.length ? Math.min(...futureDays) - daysUsed : 0,
            available,
            nextClaim,
        });
    };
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
        if (packet.constructor.name === 'GetClubGiftInfoComposer')
            queueMicrotask(replyWithGifts);
        if (packet.constructor.name === 'SelectClubGiftComposer') {
            const number = Number(payload[1]);
            const gift = giftFixtures.find(
                item => item.offer.localizationId === payload[0],
            );
            const granted =
                !!gift && unlocked(gift.daysRequired) && number === claimed + 1;
            if (granted) {
                claimed++;
                claimedThroughDay = daysUsed;
            }
            queueMicrotask(() => {
                clubGifts.settle({
                    code: String(payload[0]),
                    claimNumber: number,
                    granted,
                });
                replyWithGifts();
            });
        }
        return true;
    };
    furniData.isReady = true;
    if (!params.has('nonmember')) user.setClubSubscription(true, 7 * 24 * 60, true);
    catalog.setTree(tree());
    windows.show('catalog');
    if (requestedDays !== null) catalog.openPageByName('club_gifts');

    const refresh = () => {
        catalog.invalidateIndex();
        catalog.setTree(tree());
    };
</script>

<main class="min-h-screen bg-[#34505c] p-3 font-sans text-white">
    <div class="flex max-w-[1000px] flex-wrap gap-2 text-xs">
        <select
            aria-label="Review layout"
            class="bg-white text-black"
            value={catalog.activePage?.layoutCode}
            onchange={event => catalog.openPageByName(event.currentTarget.value)}
        >
            {#each reviewCodes as code (code)}<option value={code}>{code}</option
                >{/each}
        </select>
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
    <PurseView />
    <FeatureHost />
</main>
