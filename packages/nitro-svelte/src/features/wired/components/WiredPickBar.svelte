<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { furniLabel } from '../furniLabels';
    import { roomPick } from '#base/core/room/roomPick.state.svelte';

    /*
     * What the room is being asked for, while it is being asked. Every member reads as
     * what it is — a furniture type's own name and icon, a player's name, a tile's
     * coordinates (D-W23) — and hovering a row lights that one harder in the room.
     * Done hands the answer back; Escape (in WiredView) or Cancel drops it.
     */
    const members = $derived([
        ...roomPick.furni.map(pick => {
            const label = furniLabel(pick.definitionId, pick.category);

            return {
                id: `furni-${String(pick.furniId)}`,
                objectId: pick.furniId,
                iconUrl: label.iconUrl,
                label: `${label.name} (${String(pick.x)}, ${String(pick.y)})`,
            };
        }),
        ...roomPick.players.map(pick => ({
            id: `player-${String(pick.playerId)}`,
            objectId: pick.objectId,
            iconUrl: undefined,
            label: pick.name,
        })),
        ...roomPick.tiles.map(tile => ({
            id: `tile-${String(tile.x)}-${String(tile.y)}`,
            objectId: undefined,
            iconUrl: undefined,
            label: `${String(tile.x)}, ${String(tile.y)}`,
        })),
    ]);
</script>

<div class="pick-bar">
    <p class="pick-prompt">{roomPick.prompt}</p>

    {#if members.length}
        <ul class="pick-members">
            {#each members as member (member.id)}
                <li
                    onmouseenter={() => roomPick.hover(member.objectId)}
                    onmouseleave={() => roomPick.hover(undefined)}
                >
                    {#if member.iconUrl}
                        <img class="icon" src={member.iconUrl} alt="" />
                    {/if}
                    <span class="name">{member.label}</span>
                </li>
            {/each}
        </ul>
    {:else}
        <p class="empty">
            {i18n.t('wired.pick.empty', 'Nothing picked yet.')}
        </p>
    {/if}

    <div class="pick-actions">
        <button type="button" class="nitro-button" onclick={() => roomPick.cancel()}>
            {i18n.t('wired.pick.cancel', 'Cancel')}
        </button>
        <button
            type="button"
            class="nitro-button nitro-button-primary"
            onclick={() => roomPick.commit()}
        >
            {i18n.t('wired.pick.done', 'Done')}
        </button>
    </div>
</div>

<style>
    .pick-bar {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 4px;
        padding: 5px 6px;
        border: 1px solid #21c1e2;
        border-radius: 3px;
        background: rgb(33 193 226 / 12%);
    }

    .pick-prompt {
        margin: 0;
        color: #ffffff;
        font-size: 11px;
        font-weight: 700;
    }

    .empty {
        margin: 0;
        color: rgb(255 255 255 / 0.55);
        font-size: 11px;
    }

    .pick-members {
        display: flex;
        margin: 0;
        flex-direction: column;
        gap: 1px;
        padding: 0;
        list-style: none;
    }

    .pick-members li {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 1px 3px;
        border-radius: 2px;
        font-size: 11px;
    }

    .pick-members li:hover {
        background: rgb(255 255 255 / 0.14);
    }

    .icon {
        flex: none;
        max-width: 22px;
        max-height: 22px;
        image-rendering: pixelated;
    }

    .name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pick-actions {
        display: flex;
        justify-content: flex-end;
        gap: 4px;
    }
</style>
