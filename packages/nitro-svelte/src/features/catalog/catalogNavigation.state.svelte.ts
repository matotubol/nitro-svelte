import { connectionScope } from '#base/runtime/session/scopes';
import { windows } from '#base/runtime/windows/windows.state.svelte';

export type CatalogDestination =
    | { kind: 'frontPage' }
    | { kind: 'pageName'; pageName: string }
    | { kind: 'pageId'; pageId: number; offerId: number }
    | { kind: 'offerId'; offerId: number };

/** A named shop destination survives the catalog's lazy mount and index request. */
export class CatalogNavigationState {
    request: CatalogDestination | undefined = $state.raw(undefined);

    private returnRecipient?: string;

    openReturnGift(recipient: string): void {
        this.open('gift_shop');
        this.returnRecipient = recipient;
    }

    takeReturnRecipient(): string | undefined {
        const recipient = this.returnRecipient;
        this.returnRecipient = undefined;
        return recipient;
    }

    constructor() {
        connectionScope.onReset(() => {
            this.request = undefined;
            this.returnRecipient = undefined;
        });
    }

    open(pageName?: string): void {
        this.returnRecipient = undefined;
        this.request = pageName
            ? { kind: 'pageName', pageName }
            : { kind: 'frontPage' };
        windows.show('catalog');
    }

    openPage(pageId: number, offerId = -1): void {
        this.returnRecipient = undefined;
        this.request = { kind: 'pageId', pageId, offerId };
        windows.show('catalog');
    }

    openOffer(offerId: number): void {
        this.returnRecipient = undefined;
        this.request = { kind: 'offerId', offerId };
        windows.show('catalog');
    }

    clear(): void {
        this.request = undefined;
    }
}

export const catalogNavigation = new CatalogNavigationState();
