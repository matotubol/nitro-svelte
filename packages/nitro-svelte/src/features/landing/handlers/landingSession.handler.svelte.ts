import { untrack } from 'svelte';
import { PromoArticlesMessage, UserObjectMessage } from '@nitrodevco/nitro-packets';
import { room } from '#base/features/room/api';
import { user } from '#base/features/user/api';
import { listen } from '#base/runtime/net/listen.svelte';
import { landing } from '../landing.state.svelte';

export function landingSessionHandler(): void {
    listen(PromoArticlesMessage, data => landing.receiveArticles(data.articles));
    listen(UserObjectMessage, () => landing.refresh());
    $effect(() => {
        if (user.userId > 0 && room.phase === 'idle') untrack(() => landing.refresh());
    });
}
