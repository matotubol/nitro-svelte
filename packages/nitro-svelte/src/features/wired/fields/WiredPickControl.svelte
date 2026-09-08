<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import type { RoomPickForm, RoomPickHover } from '#base/features/room/api';
    import { roomPick } from '#base/features/room/api';

    import { wired } from '../wired.state.svelte';

    /*
     * The room as a field's input (D-E40): the chips of what it holds, one "Pick in room"
     * button that arms the field, and a line saying what to click. While the field is armed
     * the room lights its members and every click lands here; hovering a chip lights that
     * member harder. Nothing is typed and nothing is confirmed — the chips ARE the value.
     */
    export type WiredPickMember = {
        readonly key: string;
        readonly name: string;
        readonly iconUrl: string | undefined;
        /** what the room lights when the chip is hovered; undefined for a member the room cannot point at */
        readonly hover: RoomPickHover | undefined;
    };

    type Props = {
        instance: string;
        fieldName: string;
        /** what a click may add; empty for a field the room cannot answer */
        forms: readonly RoomPickForm[];
        members: readonly WiredPickMember[];
        onremove: (index: number) => void;
    };

    const { instance, fieldName, forms, members, onremove }: Props = $props();

    const armed = $derived(wired.isArmed(instance, fieldName));
    const refused = $derived(armed ? roomPick.refused : undefined);
    const takesFurni = $derived(forms.includes('furni'));
    const takesTiles = $derived(forms.includes('tile'));
    const takesKind = $derived(!takesFurni && forms.includes('definition'));

    /** What to click, said once; after a click the field could not take, said as a correction. */
    const hint = $derived.by((): string | undefined => {
        if (!armed) return undefined;

        if (refused === 'furni')
            return i18n.t('wired.pick.hint.nottiles', 'Click a tile, not furniture');
        if (refused === 'tile') {
            return takesKind
                ? i18n.t(
                      'wired.pick.hint.notkind',
                      'Click a piece of furniture to take its kind, not a tile',
                  )
                : i18n.t(
                      'wired.pick.hint.notfurni',
                      'Click a piece of furniture, not a tile',
                  );
        }

        if (takesKind)
            return i18n.t(
                'wired.pick.hint.kind',
                'Click a piece of furniture to take its kind',
            );
        if (takesFurni && takesTiles)
            return i18n.t(
                'wired.pick.hint.both',
                'Click furniture or tiles in the room',
            );
        if (takesTiles)
            return i18n.t('wired.pick.hint.tiles', 'Click tiles in the room');

        return i18n.t('wired.pick.hint.furni', 'Click furniture in the room');
    });
</script>

<div class="control">
    {#if members.length > 0}
        <div class="members">
            {#each members as member, index (member.key)}
                <span
                    class="member"
                    role="listitem"
                    onmouseenter={() => roomPick.hover(member.hover)}
                    onmouseleave={() => roomPick.hover(undefined)}
                >
                    {#if member.iconUrl}
                        <img src={member.iconUrl} alt="" />
                    {/if}
                    <span class="name">{member.name}</span>
                    <button
                        type="button"
                        class="remove"
                        aria-label={i18n.t('generic.remove', 'Remove')}
                        onclick={() => onremove(index)}>×</button
                    >
                </span>
            {/each}
        </div>
    {/if}

    {#if forms.length > 0}
        <div class="row">
            <button
                type="button"
                class="nitro-button pick"
                class:armed
                aria-pressed={armed}
                onclick={() => wired.arm(instance, fieldName)}
            >
                <span class="dot"></span>
                {armed
                    ? i18n.t('wired.pick.picking', 'Picking in room')
                    : i18n.t('wired.pick.room', 'Pick in room')}
            </button>
            {#if hint}
                <span class="hint" class:refused={refused !== undefined}>{hint}</span>
            {/if}
        </div>
    {/if}
</div>

<style>
    .control {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .members,
    .row {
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
        cursor: default;
    }

    .member:hover {
        border-color: rgb(79 216 255 / 0.8);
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

    .pick {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    .dot {
        width: 7px;
        height: 7px;
        border-radius: 4px;
        background: rgb(255 255 255 / 0.35);
    }

    .pick.armed {
        border-color: rgb(79 216 255 / 0.9);
        background: rgb(79 216 255 / 0.18);
    }

    .pick.armed .dot {
        background: #4fd8ff;
        box-shadow: 0 0 6px #4fd8ff;
    }

    .hint {
        color: rgb(255 255 255 / 0.55);
        font-size: 10px;
    }

    .hint.refused {
        color: #ffb480;
    }
</style>
