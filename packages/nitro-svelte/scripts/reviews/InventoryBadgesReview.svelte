<script lang="ts">
    import InventoryView from '../../src/features/inventory/InventoryView.svelte';
    import { inventory } from '../../src/features/inventory/inventory.state.svelte';
    import { inventoryBadges as badges } from '../../src/features/inventory/inventoryBadges.state.svelte';
    import { i18n } from '../../src/runtime/localization/i18n.state.svelte';
    import { config } from '../../src/runtime/config/config.state.svelte';
    import { socket } from '../../src/runtime/net/socket.svelte';
    import {
        GetBadgesComposer,
        GetSelectedBadgesComposer,
        SetActivatedBadgesComposer,
    } from '@nitrodevco/nitro-packets';
    import { user } from '../../src/features/user/api';
    import type {
        EquippedBadge,
        InventoryBadge,
    } from '../../src/features/inventory/inventoryBadge';
    import BadgeInfo from '../../src/ui/avatar/BadgeInfo.svelte';
    import BadgeRarityTag from '../../src/ui/avatar/BadgeRarityTag.svelte';
    const imageCodes = ['ADM', '001IT', '01GOTW', '02gotw', '03gotw', '15H01', '15H02'];
    const samples: InventoryBadge[] = Array.from({ length: 207 }, (_, index) => ({
        id: index + 1,
        code:
            imageCodes.at(index) ??
            (index % 3 === 0 ? 'ACH_Test' + index : 'TEST_' + index),
        rarity: index % 7,
        ownerCount: index % 7 === 0 ? 0 : 10 + index,
        unseen: index < 2,
    }));
    config.set({
        'badge.asset.url': 'http://localhost:5555/c_images/album1584/%badgename%.gif',
        'badge_rarity.uncommon': true,
    });
    i18n.merge(
        Object.fromEntries(
            samples.flatMap((badge, index) => [
                [
                    'badge_name_' + badge.code,
                    index === 0
                        ? 'A very long achievement badge name for layout review'
                        : 'Explorer ' + index,
                ],
                [
                    'badge_desc_' + badge.code,
                    'Awarded for exploring the hotel and finding hidden secrets with your friends.',
                ],
            ]),
        ),
    );
    let mounted = $state(true);
    let reject = $state(false);
    let glowRun = $state(0);
    let glowSamples: HTMLDivElement;
    let glowFrame = $state<number>();
    const freezeGlow = (milliseconds: number) => {
        glowFrame = milliseconds;
        for (const svg of glowSamples.querySelectorAll('svg')) {
            svg.pauseAnimations();
            svg.setCurrentTime(milliseconds / 1000);
        }
    };
    const replayGlow = () => {
        glowFrame = undefined;
        glowRun++;
    };
    let dropReply = $state(false);
    let serverBadges: readonly InventoryBadge[] = $state.raw(samples);
    let confirmed: readonly EquippedBadge[] = [];
    user.setUserInfo({ ...user.info, userId: 7 });
    const applyEquipment = (equipment: readonly EquippedBadge[]) => {
        confirmed = equipment;
        badges.applyEquipped(confirmed);
    };
    // Fixture server: acknowledge through the same state entry point used by the packet handler.
    socket.send = packet => {
        if (packet instanceof GetSelectedBadgesComposer) {
            if (!dropReply) badges.applyEquipped(confirmed);
            return;
        }
        if (packet instanceof GetBadgesComposer) {
            if (!dropReply) badges.loadBadges(serverBadges);
            return;
        }
        if (!(packet instanceof SetActivatedBadgesComposer)) return;
        if (reject) {
            if (!dropReply) badges.applyEquipped(confirmed);
            return;
        }
        const fields = packet.compose();
        confirmed = serverBadges.flatMap(badge => {
            const index = fields.indexOf(badge.code);
            return index < 0 ? [] : [{ ...badge, slot: Number(fields[index - 1]) }];
        });
        if (!dropReply) badges.applyEquipped(confirmed);
    };
    const populated = () => {
        serverBadges = samples;
        badges.reset();
        badges.loadBadges(serverBadges);
        applyEquipment([]);
    };
    const commonAtCutoff = () => {
        // The server sends effective metadata; the client does not derive rarity from counts.
        serverBadges = serverBadges.map(badge =>
            badge.code === imageCodes[2]
                ? { ...badge, rarity: 0, ownerCount: 0 }
                : badge,
        );
        badges.loadBadges(serverBadges);
        applyEquipment(
            confirmed.map(badge => ({
                ...badge,
                ...serverBadges.find(item => item.code === badge.code),
            })),
        );
    };
    inventory.loadStrip([]);
    populated();
</script>

<div class="flex flex-wrap gap-3 p-3 text-black">
    <button onclick={populated}>Populated</button>
    <button
        onclick={() => {
            badges.reset();
            badges.loadBadges([]);
            applyEquipment([]);
        }}>Empty</button
    >
    <button
        onclick={() =>
            applyEquipment(
                serverBadges
                    .slice(0, 5)
                    .map((badge, index) => ({ ...badge, slot: index + 1 })),
            )}>Five equipped</button
    >
    <button onclick={() => (mounted = !mounted)}>Close / reopen</button>
    <label><input type="checkbox" bind:checked={reject} /> Reject equip</label>
    <label><input type="checkbox" bind:checked={dropReply} /> Drop replies</label>
    <button onclick={replayGlow}>Replay rarity glow</button>
    <button onclick={commonAtCutoff}>Common at 1,000 owners</button>
</div>
{#if mounted}<InventoryView />{/if}
<div
    class="absolute top-[470px] left-[220px] max-w-[calc(100%-240px)] rounded bg-[#333333] p-4"
>
    <div bind:this={glowSamples} class="flex flex-wrap gap-4">
        {#key glowRun}
            {#each serverBadges.slice(0, 7) as badge (badge.code + ':' + badge.rarity)}
                <div class="flex flex-col items-center gap-3">
                    <BadgeInfo
                        code={badge.code}
                        rarity={badge.rarity}
                        ownerCount={badge.ownerCount}
                    />
                    <BadgeRarityTag rarity={badge.rarity} uncommon />
                </div>
            {/each}
        {/key}
    </div>
    <div class="mt-4 flex flex-wrap items-center gap-3 text-xs text-white">
        <span>Freeze glow:</span>
        {#each [0, 16, 192, 208, 480, 496] as milliseconds}
            <button
                class="rounded border px-2 py-1"
                aria-pressed={glowFrame === milliseconds}
                onclick={() => freezeGlow(milliseconds)}>{milliseconds} ms</button
            >
        {/each}
        <span aria-live="polite">
            {glowFrame === undefined
                ? 'Playing on replay or hover'
                : `Frozen at ${glowFrame} ms`}
        </span>
    </div>
</div>
