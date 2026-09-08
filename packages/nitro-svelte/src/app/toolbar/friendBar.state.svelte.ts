import { connectionScope } from '#base/runtime/session/scopes';

export class FriendBarState {
    selected: string | null = $state(null);
    start = $state(0);

    constructor() {
        connectionScope.onReset(() => {
            this.selected = null;
            this.start = 0;
        });
    }

    toggle(key: string): void {
        this.selected = this.selected === key ? null : key;
    }
    close(): void {
        this.selected = null;
    }
    page(start: number): void {
        this.start = start;
        this.close();
    }
}

export const friendBar = new FriendBarState();
