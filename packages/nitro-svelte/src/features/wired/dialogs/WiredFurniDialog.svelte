<script lang="ts">
    import { RoomObjectCategoryEnum, WiredValueType } from '@nitrodevco/nitro-api';
    import { untrack } from 'svelte';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { roomSelection } from '#base/features/room/api';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';

    import { furniLabel } from '../model/wiredFurniLabel';
    import type { WiredDialog, WiredVariableRow } from '../wired.state.svelte';
    import { ROLE_VARIABLE, wired } from '../wired.state.svelte';

    /*
     * The roles panel (D-E33): the piece of furniture under the author's hand and what it
     * holds, one row per variable the room defines for a thing, and under that every piece
     * that holds something. A piece is chosen by clicking it in the room while the panel is
     * open, or by asking the room for one. A room with no variable for a thing yet gets a
     * Role row that defines one on its first Set.
     */
    type Props = {
        dialog: Extract<WiredDialog, { kind: 'furni' }>;
        x: number;
        y: number;
    };

    const { dialog, x, y }: Props = $props();

    const piece = $derived(dialog.piece);
    const label = $derived(
        piece ? furniLabel(piece.definitionId, piece.category) : undefined,
    );
    const rows = $derived(wired.entityVariables);

    // what the author is typing per row, until Set hands it to the room
    let drafts = $state<Record<string, string>>({});

    // the room's selection is the click the panel answers to: a piece clicked while the
    // panel is open becomes the one it is about. The action reads the dialogs it moves,
    // so it runs untracked (rule 3) — the selection is the only thing this effect follows
    $effect(() => {
        const selected = roomSelection.selected;

        if (!selected) return;
        if (
            selected.category !== RoomObjectCategoryEnum.Floor &&
            selected.category !== RoomObjectCategoryEnum.Wall
        )
            return;

        untrack(() => wired.inspectObject(selected.objectId, selected.category));
    });

    /** A stored JSON value as the row shows it: text without its quotes, a number as it is. */
    const shown = (valueJson: string | undefined): string => {
        if (valueJson === undefined || valueJson === '') return '';

        try {
            const parsed: unknown = JSON.parse(valueJson);

            return typeof parsed === 'string' ? parsed : JSON.stringify(parsed);
        } catch {
            return valueJson;
        }
    };

    /** What a row's text becomes on the wire, by the variable's type. */
    const toJson = (row: WiredVariableRow | undefined, text: string): string => {
        switch (row?.valueType) {
            case WiredValueType.Integer:
            case WiredValueType.Decimal:
                return String(Number(text) || 0);
            case WiredValueType.Boolean:
                return text.trim().toLowerCase() === 'true' ? 'true' : 'false';
            case undefined:
            case WiredValueType.Text:
                return JSON.stringify(text);
            default:
                return text;
        }
    };

    const draftOf = (name: string, furniId: number): string =>
        drafts[name] ?? shown(wired.furniValue(furniId, name));

    const set = (name: string) => {
        if (!piece) return;

        const row = rows.find(candidate => candidate.name === name);
        const text = draftOf(name, piece.furniId);

        if (row) wired.setPieceValue(piece.furniId, name, toJson(row, text));
        else wired.assignRole(piece.furniId, text);

        drafts = Object.fromEntries(
            Object.entries(drafts).filter(([key]) => key !== name),
        );
    };

    const armed = $derived(wired.armed?.instance === dialog.instance);

    const pieceName = (furniId: number): string => {
        const known = wired.pieceOf(furniId);

        return known
            ? furniLabel(known.definitionId, known.category).name
            : `#${String(furniId)}`;
    };

    const heldBy = (furniId: number): string =>
        wired.furniValues
            .filter(row => row.furniId === furniId)
            .map(
                row =>
                    `${rows.find(candidate => candidate.name === row.name)?.displayName ?? row.name} ${shown(row.valueJson)}`,
            )
            .join(' · ');

    const choose = (furniId: number) => {
        const known = wired.pieceOf(furniId);

        wired.inspect(
            known ?? {
                furniId,
                definitionId: 0,
                category: RoomObjectCategoryEnum.Floor,
            },
        );
    };
</script>

<FloatingPanel
    id="wired"
    instance={dialog.instance}
    title={i18n.t('wired.roles', 'Roles')}
    initialX={x}
    initialY={y}
    width={320}
    onclose={() => wired.closeDialog(dialog.instance)}
    onactivate={() => wired.focusDialog(dialog.instance)}
>
    <div class="dialog">
        <div class="piece">
            {#if piece && label}
                {#if label.iconUrl}
                    <img src={label.iconUrl} alt="" />
                {/if}
                <span class="name">{label.name}</span>
            {:else}
                <span class="none"
                    >{i18n.t(
                        'wired.roles.none',
                        'Click a piece of furniture in the room',
                    )}</span
                >
            {/if}
            <span class="spacer"></span>
            <button
                type="button"
                class="nitro-button"
                class:armed
                onclick={() => wired.armRoles()}
            >
                {armed
                    ? i18n.t('wired.pick.picking', 'Picking in room')
                    : i18n.t('wired.pick.room', 'Pick in room')}
            </button>
        </div>

        {#if piece}
            {@const furniId = piece.furniId}
            <div class="rows">
                {#each rows as row (row.name)}
                    <label class="row">
                        <span class="nitro-label">{row.displayName || row.name}</span>
                        <input
                            type="text"
                            class="nitro-field"
                            value={draftOf(row.name, furniId)}
                            oninput={event =>
                                (drafts = {
                                    ...drafts,
                                    [row.name]: event.currentTarget.value,
                                })}
                            onkeydown={event => {
                                if (event.key === 'Enter') set(row.name);
                            }}
                        />
                        <button
                            type="button"
                            class="nitro-button nitro-button-primary"
                            onclick={() => set(row.name)}
                        >
                            {i18n.t('wired.roles.set', 'Set')}
                        </button>
                    </label>
                {:else}
                    <label class="row">
                        <span class="nitro-label"
                            >{i18n.t('wired.roles.role', 'Role')}</span
                        >
                        <input
                            type="text"
                            class="nitro-field"
                            value={draftOf(ROLE_VARIABLE, furniId)}
                            oninput={event =>
                                (drafts = {
                                    ...drafts,
                                    [ROLE_VARIABLE]: event.currentTarget.value,
                                })}
                            onkeydown={event => {
                                if (event.key === 'Enter') set(ROLE_VARIABLE);
                            }}
                        />
                        <button
                            type="button"
                            class="nitro-button nitro-button-primary"
                            onclick={() => set(ROLE_VARIABLE)}
                        >
                            {i18n.t('wired.roles.set', 'Set')}
                        </button>
                    </label>
                {/each}
            </div>
        {/if}

        {#if wired.piecesWithValues.length > 0}
            <ul class="pieces">
                {#each wired.piecesWithValues as furniId (furniId)}
                    <li>
                        <button
                            type="button"
                            class="entry"
                            class:current={furniId === piece?.furniId}
                            onclick={() => choose(furniId)}
                        >
                            <span class="name">{pieceName(furniId)}</span>
                            <span class="held">{heldBy(furniId)}</span>
                        </button>
                    </li>
                {/each}
            </ul>
        {/if}
    </div>
</FloatingPanel>

<style>
    .dialog {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 12px;
    }

    .armed {
        border-color: rgb(79 216 255 / 0.9);
        background: rgb(79 216 255 / 0.18);
    }

    .piece {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 24px;
    }

    .piece img {
        width: 24px;
        height: 24px;
        object-fit: contain;
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .none {
        color: rgb(255 255 255 / 0.55);
    }

    .spacer {
        flex: 1 1 auto;
    }

    .rows {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .row {
        display: grid;
        grid-template-columns: 1fr;
        gap: 3px;
    }

    .row input {
        min-width: 0;
    }

    .pieces {
        margin: 0;
        padding: 6px 0 0;
        border-top: 1px solid rgb(0 0 0 / 0.35);
        list-style: none;
    }

    .entry {
        display: flex;
        width: 100%;
        align-items: baseline;
        gap: 8px;
        padding: 3px 4px;
        border: 0;
        border-radius: 3px;
        background: transparent;
        color: inherit;
        text-align: left;
        cursor: pointer;
    }

    .entry:hover,
    .entry.current {
        background: rgb(255 255 255 / 0.08);
    }

    .entry .name {
        flex: none;
        max-width: 45%;
    }

    .held {
        min-width: 0;
        overflow: hidden;
        color: rgb(255 255 255 / 0.6);
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
