import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import { flyToToolbar } from '#base/runtime/windows/toolbarMotion';
import { catalog } from './catalog.state.svelte';

export function catalogPurchaseAnimation(page: HTMLElement) {
    let visibility: IntersectionObserver | undefined;
    const unsubscribe = catalog.onPurchased(({ pageId, offer }) => {
        visibility?.disconnect();
        visibility = undefined;
        if (pageId !== catalog.activePage?.pageId) return;
        const artwork = page.querySelector(`[data-offer-icon="${offer.offerId}"]`);
        const image =
            artwork instanceof HTMLImageElement
                ? artwork
                : artwork?.querySelector('img');
        if (!image) return;

        // The virtual grid also mounts rows just outside its scroll viewport.
        const observer = new IntersectionObserver(([entry]) => {
            observer.disconnect();
            if (visibility !== observer) return;
            visibility = undefined;
            if (
                pageId !== catalog.activePage?.pageId ||
                !entry.intersectionRect.width ||
                !entry.intersectionRect.height ||
                !page.contains(image)
            )
                return;
            flyToToolbar(
                image,
                offer.product.productType === FurnitureTypeEnum.Effect
                    ? 'MEMENU'
                    : 'INVENTORY',
            );
        });
        visibility = observer;
        observer.observe(image);
    });

    return {
        destroy() {
            unsubscribe();
            visibility?.disconnect();
            visibility = undefined;
        },
    };
}
