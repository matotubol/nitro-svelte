<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { roomPick } from '#base/core/room/roomPick.state.svelte';

    /*
     * What the room is being asked for, while it is being asked. Hovering a row pulses
     * that member's badge in the room; the answer is handed back by Done, and Escape (in
     * WiredView) or Cancel drops it.
     */
    const members = $derived([
        ...roomPick.furni.map(pick => ({
            id: pick.furniId,
            objectId: pick.furniId,
            label: `#${pick.furniId} (${pick.x}, ${pick.y})`,
        })),
        ...roomPick.players.map(pick => ({
            id: pick.playerId,
            objectId: pick.objectId,
            label: pick.name,
        })),
        ...roomPick.tiles.map(tile => ({
            id: tile.x * 1000 + tile.y,
            objectId: undefined,
            label: `${tile.x}, ${tile.y}`,
        })),
    ]);
</script>

<div class="pick-bar">
    <p class="pick-prompt">{roomPick.prompt}</p>

    <ol class="pick-members">
        {#each members as member, index (member.id)}
            <li
                onmouseenter={() => roomPick.hover(member.objectId)}
                onmouseleave={() => roomPick.hover(undefined)}
            >
                <span class="pick-index">{index + 1}</span>
                {member.label}
            </li>
        {/each}
    </ol>

    <div class="pick-actions">
        <button type="button" onclick={() => roomPick.commit()}>
            {i18n.t('wired.pick.done', 'Done')}
        </button>
        <button type="button" onclick={() => roomPick.cancel()}>
            {i18n.t('wired.pick.cancel', 'Cancel')}
        </button>
    </div>
</div>

<style>
    .pick-bar {
        flex: none;
        padding: 6px 8px;
        border: 1px solid #21c1e2;
        border-radius: 4px;
        background: rgb(33 193 226 / 12%);
    }

    .pick-prompt {
        margin: 0 0 4px;
        font-weight: 700;
    }

    .pick-members {
        display: flex;
        margin: 0 0 6px;
        flex-direction: column;
        gap: 2px;
        padding: 0;
        list-style: none;
    }

    .pick-members li {
        cursor: default;
    }

    .pick-index {
        display: inline-block;
        min-width: 14px;
        opacity: 0.6;
    }

    .pick-actions {
        display: flex;
        gap: 6px;
    }

    .pick-actions button {
        padding: 2px 8px;
        border: 0;
        border-radius: 3px;
        background: var(--color-neutral-700);
        color: white;
        cursor: pointer;
    }
</style>
