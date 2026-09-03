<script lang="ts">
    import { NitroLogger } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import type { RoomPickMode } from '#base/core/room/roomPick.state.svelte';
    import { roomPick } from '#base/core/room/roomPick.state.svelte';

    import type { WiredFieldKind } from '../vocabulary';
    import { wired } from '../wired.state.svelte';

    type Props = {
        label: string;
        value: unknown;
        /** Tile, TileSet, FurniPicks or PlayerPicks — one gesture, four shapes */
        kind: WiredFieldKind;
        stepKey: string;
        fieldName: string;
    };

    const { label, value, kind, stepKey, fieldName }: Props = $props();

    /*
     * The four field kinds that are answered by pointing at the room (D-W18). They differ
     * only in what the room is asked for and whether the answer is one thing or a list, so
     * they share one editor rather than four that would drift.
     */
    const MODES: Partial<Record<WiredFieldKind, RoomPickMode>> = {
        Tile: 'tile',
        TileSet: 'tile',
        FurniPicks: 'furni',
        PlayerPicks: 'player',
    };

    const mode = $derived(MODES[kind] ?? 'tile');
    const single = $derived(kind === 'Tile');

    const members = $derived(
        Array.isArray(value)
            ? (value as unknown[])
            : value === undefined
              ? []
              : [value],
    );

    /** Whatever a member is, said in one short line. */
    const describe = (member: unknown): string => {
        if (typeof member === 'number') return String(member);

        if (typeof member === 'object' && member !== null) {
            const record = member as Record<string, unknown>;

            if (typeof record.furniId === 'number') {
                return `#${record.furniId} (${String(record.x)}, ${String(record.y)})`;
            }

            if (typeof record.x === 'number') {
                return `${String(record.x)}, ${String(record.y)}`;
            }
        }

        return JSON.stringify(member);
    };

    /** The object id whose badge the room should pulse for this row, when it has one. */
    const badgeOf = (member: unknown): number | undefined =>
        typeof member === 'object' && member !== null
            ? ((member as Record<string, unknown>).furniId as number | undefined)
            : typeof member === 'number'
              ? member
              : undefined;
</script>

<div class="field picks">
    <span>{label}</span>
    <div class="picked">
        {#each members as member, index (index)}
            <span
                class="member"
                onmouseenter={() => roomPick.hover(badgeOf(member))}
                onmouseleave={() => roomPick.hover(undefined)}
                role="listitem"
            >
                {describe(member)}
            </span>
        {/each}
        <button
            type="button"
            disabled={roomPick.isPicking}
            onclick={() => {
                wired
                    .pickInto(
                        stepKey,
                        fieldName,
                        mode,
                        i18n.t('wired.pick.prompt', 'Click in the room, then Done.'),
                        single,
                    )
                    .catch((error: unknown) =>
                        NitroLogger.error('Wired pick failed', error),
                    );
            }}
        >
            {i18n.t('wired.pick.start', 'Pick in room')}
        </button>
    </div>
</div>

<style>
    .field {
        display: flex;
        align-items: flex-start;
        gap: 6px;
    }

    .field > span {
        flex: none;
        min-width: 84px;
        opacity: 0.75;
    }

    .picked {
        display: flex;
        flex: 1 1 auto;
        min-width: 0;
        flex-wrap: wrap;
        align-items: center;
        gap: 3px;
    }

    .member {
        padding: 0 4px;
        border-radius: 3px;
        background: var(--color-neutral-700);
    }

    button {
        padding: 1px 6px;
        border: 0;
        border-radius: 3px;
        background: var(--color-neutral-700);
        color: white;
        cursor: pointer;
    }

    button:disabled {
        cursor: default;
        opacity: 0.5;
    }
</style>
