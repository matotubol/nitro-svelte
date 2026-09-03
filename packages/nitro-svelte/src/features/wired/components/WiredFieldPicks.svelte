<script lang="ts">
    import { NitroLogger, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import { roomPick } from '#base/core/room/roomPick.state.svelte';

    import { furniLabel } from '../furniLabels';
    import type { WiredField as WiredFieldSchema } from '../vocabulary';
    import { wired } from '../wired.state.svelte';
    import WiredField from './WiredField.svelte';

    type Props = {
        field: WiredFieldSchema;
        value: unknown;
        stepKey: string;
    };

    const { field, value, stepKey }: Props = $props();

    /*
     * Every field that is answered by pointing at the room (D-W18, D-W21): a tile, a set
     * of tiles, one piece of furniture, several, a furniture type, or players. They differ
     * only in what the room is asked for and how the answer reads back, so they share one
     * editor rather than six that would drift.
     *
     * Nothing here is typed. A furniture reference is shown by its type's own name and
     * icon — the ones the catalog and the inventory draw — never as a database id.
     */

    /** One member as it is listed: a name, an icon when the thing has one, and its badge. */
    type Member = {
        readonly key: string;
        readonly name: string;
        readonly iconUrl: string | undefined;
        /** the room object to light up while this row is hovered, when there is one */
        readonly objectId: number | undefined;
    };

    const asRecord = (member: unknown): Record<string, unknown> | undefined =>
        typeof member === 'object' && member !== null
            ? (member as Record<string, unknown>)
            : undefined;

    const describe = (member: unknown, index: number): Member => {
        const key = String(index);

        if (field.kind === 'FurniDefinition' && typeof member === 'number') {
            const label = furniLabel(member, RoomObjectCategoryEnum.Floor);

            return {
                key,
                name: label.name,
                iconUrl: label.iconUrl,
                objectId: undefined,
            };
        }

        if (field.kind === 'Furni' && typeof member === 'number') {
            return {
                key,
                name: i18n.t('wired.pick.furni', 'Furniture'),
                iconUrl: undefined,
                objectId: member,
            };
        }

        if (field.kind === 'PlayerPicks' && typeof member === 'number') {
            const picked = roomPick.players.find(player => player.playerId === member);

            return {
                key,
                name: picked?.name ?? `#${String(member)}`,
                iconUrl: undefined,
                objectId: picked?.objectId,
            };
        }

        const record = asRecord(member);

        if (record && typeof record.furniId === 'number') {
            const definitionId =
                typeof record.definitionId === 'number' ? record.definitionId : 0;
            const label = furniLabel(definitionId, RoomObjectCategoryEnum.Floor);

            return {
                key,
                name: `${label.name} (${String(record.x)}, ${String(record.y)})`,
                iconUrl: label.iconUrl,
                objectId: record.furniId,
            };
        }

        if (record && typeof record.x === 'number') {
            return {
                key,
                name: `${String(record.x)}, ${String(record.y)}`,
                iconUrl: undefined,
                objectId: undefined,
            };
        }

        return {
            key,
            name: JSON.stringify(member),
            iconUrl: undefined,
            objectId: undefined,
        };
    };

    const members = $derived(
        (Array.isArray(value)
            ? (value as unknown[])
            : value === undefined
              ? []
              : [value]
        ).map(describe),
    );

    const pick = () => {
        wired
            .pickInto(
                stepKey,
                field.name,
                field.kind,
                i18n.t('wired.pick.prompt', 'Click in the room, then Done.'),
            )
            .catch((error: unknown) => NitroLogger.error('Wired pick failed', error));
    };
</script>

<WiredField {field}>
    {#snippet children(label: string)}
        <div class="picked" role="group" aria-label={label}>
            {#each members as member (member.key)}
                <span
                    class="member"
                    onmouseenter={() => roomPick.hover(member.objectId)}
                    onmouseleave={() => roomPick.hover(undefined)}
                    role="listitem"
                >
                    {#if member.iconUrl}
                        <img class="icon" src={member.iconUrl} alt="" />
                    {/if}
                    <span class="name">{member.name}</span>
                </span>
            {/each}
            <button
                type="button"
                class="nitro-button"
                disabled={roomPick.isPicking}
                onclick={pick}
            >
                {members.length
                    ? i18n.t('wired.pick.again', 'Pick again')
                    : i18n.t('wired.pick.start', 'Pick in room')}
            </button>
        </div>
    {/snippet}
</WiredField>

<style>
    .picked {
        display: flex;
        min-width: 0;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
    }

    .member {
        display: flex;
        max-width: 100%;
        align-items: center;
        gap: 3px;
        padding: 1px 5px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(255 255 255 / 0.1);
        font-size: 11px;
    }

    .member:hover {
        background: rgb(255 255 255 / 0.16);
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
</style>
