import type { GuildInfo } from '@nitrodevco/nitro-api';
import {
    GetHabboGroupDetailsComposer,
    type HabboGroupDetailsMessageType,
} from '@nitrodevco/nitro-packets';
import { TimerBag } from '#base/lib/TimerBag';
import { socket } from '#base/runtime/net/socket.svelte';

export class ProfileGroupSelection {
    guildId = $state(0);
    detail = $state.raw<HabboGroupDetailsMessageType>();
    failed = $state(false);
    private readonly timer = new TimerBag();

    sync(guilds: readonly GuildInfo[]) {
        const selected = guilds.find(g => g.groupId === this.guildId) ?? guilds.at(0);
        if (selected) this.select(selected.groupId);
        else this.reset();
    }

    select(id: number) {
        if (!Number.isSafeInteger(id) || id <= 0) return;
        if (this.guildId !== id) this.detail = undefined;
        this.guildId = id;
        this.failed = false;
        this.timer.disposeAll();
        this.timer.timeout(() => (this.failed = true), 10000);
        socket.send(
            new GetHabboGroupDetailsComposer({ guildId: id, openDetails: false }),
        );
    }

    receive(group: HabboGroupDetailsMessageType) {
        if (group.guildId !== this.guildId) return;
        this.timer.disposeAll();
        this.failed = false;
        this.detail = group;
    }

    reset() {
        this.timer.disposeAll();
        this.failed = false;
        this.guildId = 0;
        this.detail = undefined;
    }
}
