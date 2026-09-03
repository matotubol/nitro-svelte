<script lang="ts">
    import { COLUMN_FAMILIES } from '../model/wiredFamily';
    import { wired } from '../wired.state.svelte';
    import WiredBoardColumn from './WiredBoardColumn.svelte';

    /*
     * Four ordered columns and nothing else (D-E22): When › Only if › Using › Then. The
     * layout is the flow — left to right is what the room does, top to bottom inside a
     * column is the order it does it in — so there is no wire to draw and none to route.
     */
    const board = $derived(wired.board);
</script>

{#if board}
    <div class="board">
        {#each COLUMN_FAMILIES as family (family)}
            <WiredBoardColumn {family} {board} />
        {/each}
    </div>
{/if}

<style>
    .board {
        display: grid;
        min-height: 0;
        flex: 1 1 auto;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
        padding: 8px;
        overflow: auto;
    }
</style>
