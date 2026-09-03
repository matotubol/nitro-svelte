<script lang="ts">
    import { NitroLogger, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

    import { furniLabel } from '../model/wiredFurniLabel';
    import type { WiredFieldKind } from '../model/wiredVocabulary';
    import { wired } from '../wired.state.svelte';

    /*
     * Every field that is answered by pointing at the room (D-W18, D-W21): a tile, a set
     * of tiles, one piece of furniture, several, a furniture type, or players. Nothing is
     * typed — the button collapses the band, the room lights what is pointed at, and the
     * answer comes back as names and icons. A pick that is cancelled leaves the field as it was.
     */
    type Props = {
        value: unknown;
        kind: WiredFieldKind;
        label: string;
        onchange: (value: unknown) => void;
    };

    const { value, kind, label, onchange }: Props = $props();

    type Member = { readonly key: string; readonly name: string; readonly iconUrl: string | undefined };

    const asRecord = (member: unknown): Record<string, unknown> | undefined =>
        typeof member === 'object' && member !== null ? (member as Record<string, unknown>) : undefined;

    const describe = (member: unknown, index: number): Member => {
        const key = String(index);

        if (kind === 'FurniDefinition' && typeof member === 'number') {
            return { key, ...furniLabel(member, RoomObjectCategoryEnum.Floor) };
        }

        if (kind === 'Furni' && typeof member === 'number') {
            return { key, name: i18n.t('wired.pick.onepiece', 'One piece'), iconUrl: undefined };
        }

        if (kind === 'PlayerPicks' && typeof member === 'number') {
            return { key, name: `#${String(member)}`, iconUrl: undefined };
        }

        const record = asRecord(member);

        if (record && typeof record.furniId === 'number') {
            const definitionId = typeof record.definitionId === 'number' ? record.definitionId : 0;

            return { key, ...furniLabel(definitionId, RoomObjectCategoryEnum.Floor) };
        }

        if (record && typeof record.x === 'number') {
            return { key, name: `${String(record.x)}, ${String(record.y)}`, iconUrl: undefined };
        }

        return { key, name: JSON.stringify(member), iconUrl: undefined };
    };

    const members = $derived((Array.isArray(value) ? (value as unknown[]) : value === undefined ? [] : [value]).map(describe));
    const single = $derived(kind === 'Tile' || kind === 'Furni' || kind === 'FurniDefinition');

    const removeAt = (index: number) => {
        if (single) {
            onchange(undefined);

            return;
        }

        const list = Array.isArray(value) ? (value as unknown[]) : [];

        onchange(list.filter((_, position) => position !== index));
    };

    const pick = () => {
        wired
            .pick(kind, label)
            .then(picked => {
                if (picked !== undefined) onchange(picked);
            })
            .catch((error: unknown) => NitroLogger.error('Wired pick failed', error));
    };

    const buttonLabel = $derived.by(() => {
        switch (kind) {
            case 'Tile':
            case 'TileSet':
                return i18n.t('wired.pick.tiles', 'Pick tiles');
            case 'PlayerPicks':
                return i18n.t('wired.pick.players', 'Pick players');
            case 'FurniDefinition':
                return i18n.t('wired.pick.kind', 'Pick one of the kind');
            default:
                return i18n.t('wired.pick.furni', 'Select furni');
        }
    });
</script>

<div class="picks">
    {#each members as member, index (member.key)}
        <span class="member">
            {#if member.iconUrl}
                <img src={member.iconUrl} alt="" />
            {/if}
            <span class="name">{member.name}</span>
            <button type="button" class="remove" aria-label={i18n.t('generic.remove', 'Remove')} onclick={() => removeAt(index)}>×</button>
        </span>
    {/each}
    <button type="button" class="nitro-button" onclick={pick}>{buttonLabel}</button>
</div>

<style>
    .picks {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
    }

    .member {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 1px 2px 1px 4px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(255 255 255 / 0.1);
    }

    .member img {
        width: 20px;
        height: 20px;
        object-fit: contain;
    }

    .name {
        max-width: 140px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .remove {
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.6);
        cursor: pointer;
    }

    .remove:hover {
        color: #ffffff;
    }
</style>
