import { GetPromoArticlesComposer } from '@nitrodevco/nitro-packets';
import type { PromoArticle } from '@nitrodevco/nitro-packets';
import { socket } from '#base/runtime/net/socket.svelte';
import { connectionScope } from '#base/runtime/session/scopes';

export class LandingState {
    articles: readonly PromoArticle[] = $state.raw([]);
    selected = $state(0);
    loaded = $state(false);
    private lastRequest: number | undefined;

    constructor() {
        connectionScope.onReset(() => {
            this.articles = [];
            this.selected = 0;
            this.loaded = false;
            this.lastRequest = undefined;
        });
    }

    refresh(): void {
        const now = Date.now();
        if (this.lastRequest !== undefined && now - this.lastRequest < 600_000) return;
        this.lastRequest = now;
        socket.send(new GetPromoArticlesComposer({}));
    }

    receiveArticles(articles: readonly PromoArticle[]): void {
        // AS3 exposes ten navigation disks, regardless of the server's list size.
        this.articles = articles.slice(0, 10);
        this.selected = Math.min(this.selected, Math.max(0, this.articles.length - 1));
        this.loaded = true;
    }

    selectArticle(index: number): void {
        if (!Number.isInteger(index) || !this.articles.length) return;
        this.selected =
            ((index % this.articles.length) + this.articles.length) %
            this.articles.length;
    }
}

export const landing = new LandingState();
