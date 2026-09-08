<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { pickedMemberLabel } from '../model/wiredFurniLabel';
    import { holdsOne, pickFormsOf } from '../model/wiredPickFields';
    import type { WiredField } from '../model/wiredVocabulary';
    import type { WiredPickMember } from './WiredPickControl.svelte';
    import WiredPickControl from './WiredPickControl.svelte';

    /*
     * The older pick kinds (D-W18, D-W21) — a set of tiles, one piece of furniture, several,
     * a furniture type — answered the way a Subject field is (D-E40): the field is armed and
     * the room fills it click by click. A snapshot's pieces carry their state too (D-E36).
     */
    type Props = {
        instance: string;
        value: unknown;
        field: WiredField;
        onchange: (value: unknown) => void;
    };

    const { instance, value, field, onchange }: Props = $props();

    const forms = $derived(pickFormsOf(field));
    const single = $derived(holdsOne(field));
    const list = $derived(
        Array.isArray(value)
            ? (value as unknown[])
            : value === undefined
              ? []
              : [value],
    );

    const members = $derived(
        list.map((member, index): WiredPickMember => {
            const key = String(index);
            const record =
                typeof member === 'object' && member !== null
                    ? (member as Record<string, unknown>)
                    : undefined;

            switch (field.kind) {
                case 'Furni':
                    // a single furni is stored by id alone, which names nothing the room is not asked for
                    return {
                        key,
                        name: i18n.t('wired.pick.onepiece', 'One piece'),
                        iconUrl: undefined,
                        hover:
                            typeof member === 'number'
                                ? { objectId: member }
                                : undefined,
                    };
                case 'FurniDefinition': {
                    const label = pickedMemberLabel('definition', member);

                    return {
                        key,
                        name: i18n.t('wired.pick.every', 'Every %name%', {
                            name: label.name,
                        }),
                        iconUrl: label.iconUrl,
                        hover: undefined,
                    };
                }
                case 'TileSet':
                    return {
                        key,
                        ...pickedMemberLabel('tiles', member),
                        hover:
                            typeof record?.x === 'number' &&
                            typeof record.y === 'number'
                                ? { tile: { x: record.x, y: record.y } }
                                : undefined,
                    };
                default:
                    return {
                        key,
                        ...pickedMemberLabel('furni', member),
                        hover:
                            typeof record?.furniId === 'number'
                                ? { objectId: record.furniId }
                                : undefined,
                    };
            }
        }),
    );

    const removeAt = (index: number) => {
        if (single) {
            onchange(undefined);

            return;
        }

        onchange(list.filter((_, position) => position !== index));
    };
</script>

<WiredPickControl
    {instance}
    fieldName={field.name}
    {forms}
    {members}
    onremove={removeAt}
/>
