<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { roomPick } from '#base/core/room/roomPick.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';

    import { furniLabel } from '../model/wiredFurniLabel';

    /*
     * The band while the room is being asked to point at something (D-E3): one line at
     * the bottom edge naming what is asked, what has been picked so far, and Cancel / Done.
     * The room above it is whole and interactive; Escape cancels.
     */
    const members = $derived([
        ...roomPick.furni.map(pick => ({
            key: `f${String(pick.furniId)}`,
            objectId: pick.furniId,
            ...furniLabel(pick.definitionId, pick.category),
        })),
        ...roomPick.players.map(pick => ({ key: `p${String(pick.playerId)}`, objectId: pick.objectId, name: pick.name, iconUrl: undefined })),
        ...roomPick.tiles.map(tile => ({ key: `t${String(tile.x)},${String(tile.y)}`, objectId: undefined, name: `${String(tile.x)}, ${String(tile.y)}`, iconUrl: undefined })),
    ]);
</script>

<div class="pick-strip" style:z-index={windows.zIndexOf('wired')}>
    <span class="prompt">{roomPick.prompt}</span>

    <span class="members" role="list">
        {#each members as member (member.key)}
            <span
                class="member"
                role="listitem"
                onmouseenter={() => roomPick.hover(member.objectId)}
                onmouseleave={() => roomPick.hover(undefined)}
            >
                {#if member.iconUrl}
                    <img src={member.iconUrl} alt="" />
                {/if}
                {member.name}
            </span>
        {/each}
    </span>

    <button type="button" class="nitro-button" onclick={() => roomPick.cancel()}>
        {i18n.t('generic.cancel', 'Cancel')}
    </button>
    <button type="button" class="nitro-button nitro-button-primary" onclick={() => roomPick.commit()}>
        {i18n.t('wired.pick.done', 'Done')}
        {#if roomPick.count > 0}({roomPick.count}){/if}
    </button>
</div>

<style>
    .pick-strip {
        position: absolute;
        right: 0;
        bottom: var(--spacing-toolbar-h);
        left: 0;
        display: flex;
        align-items: center;
        gap: 8px;
        height: 34px;
        padding: 0 8px;
        border-top: 2px solid #21c1e2;
        background: rgb(38 37 34 / 0.98);
        color: #ffffff;
        font-size: 11px;
        pointer-events: auto;
    }

    .prompt {
        flex: none;
        font-weight: 700;
    }

    .members {
        display: flex;
        min-width: 0;
        flex: 1 1 auto;
        gap: 4px;
        overflow: hidden;
    }

    .member {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 4px;
        padding: 1px 6px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(255 255 255 / 0.1);
        white-space: nowrap;
    }

    .member img {
        width: 18px;
        height: 18px;
        object-fit: contain;
    }
</style>
