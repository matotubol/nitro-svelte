<script lang="ts">
    import { NitroLogger } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

    import { pickedMemberLabel } from '../model/wiredFurniLabel';
    import type { WiredFieldKind, WiredSubjectForm } from '../model/wiredVocabulary';
    import { wired } from '../wired.state.svelte';

    /*
     * Every field that is answered by pointing at the room (D-W18, D-W21): a tile, a set
     * of tiles, one piece of furniture, several, a furniture type, or players. Nothing is
     * typed — the button gives the room the screen, it lights what is pointed at, and the
     * answer comes back as names and icons. A pick that is cancelled leaves the field as it was.
     */
    type Props = {
        value: unknown;
        kind: WiredFieldKind;
        label: string;
        onchange: (value: unknown) => void;
    };

    const { value, kind, label, onchange }: Props = $props();

    const form = $derived.by((): WiredSubjectForm => {
        switch (kind) {
            case 'FurniDefinition':
                return 'definition';
            case 'PlayerPicks':
                return 'players';
            case 'Tile':
            case 'TileSet':
                return 'tiles';
            default:
                return 'furni';
        }
    });

    const members = $derived(
        (Array.isArray(value) ? (value as unknown[]) : value === undefined ? [] : [value]).map((member, index) => ({
            key: String(index),
            // a single furni is stored by id alone, which names nothing the room is not asked for
            ...(kind === 'Furni'
                ? { name: i18n.t('wired.pick.onepiece', 'One piece'), iconUrl: undefined }
                : pickedMemberLabel(form, member)),
        })),
    );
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
                return i18n.t('wired.pick.tile', 'Pick a tile');
            case 'TileSet':
                return i18n.t('wired.pick.tiles', 'Pick tiles');
            case 'PlayerPicks':
                return i18n.t('wired.pick.players', 'Pick players');
            case 'FurniDefinition':
                return i18n.t('wired.pick.kind', 'Pick a kind');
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
