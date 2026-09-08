<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import type { WiredBindingOption } from '../model/wiredBindings';
    import { bindingsFor } from '../model/wiredBindings';
    import { pickedMemberLabel } from '../model/wiredFurniLabel';
    import { asEveryOfKind, pickFormsOf } from '../model/wiredPickFields';
    import {
        readSubject,
        subjectMembers,
        withoutMember,
        writeSubject,
    } from '../model/wiredSubject';
    import type { WiredField } from '../model/wiredVocabulary';
    import type { WiredPickMember } from './WiredPickControl.svelte';
    import WiredPickControl from './WiredPickControl.svelte';

    /*
     * What a block acts on (D-E28): said as a sentence when it is something the frame
     * already carries — "the player who triggered it" — or picked in the room right here
     * (D-E37, D-E40): one button arms the field, the click decides whether a piece or a
     * tile lands, and where the field takes a piece or its whole kind, one switch says
     * which. Which of those the field takes is the schema's word.
     */
    type Props = {
        instance: string;
        value: unknown;
        field: WiredField;
        offered: readonly WiredBindingOption[];
        onchange: (value: unknown) => void;
    };

    const { instance, value, field, offered, onchange }: Props = $props();

    const subject = $derived(readSubject(value));
    const allowsBinding = $derived(
        field.subjectForms.length === 0 || field.subjectForms.includes('binding'),
    );
    const forms = $derived(pickFormsOf(field));
    const options = $derived(bindingsFor(offered, field.bindingKinds));
    const current = $derived(subject?.form === 'binding' ? subject.name : '');

    const members = $derived.by((): WiredPickMember[] => {
        if (!subject) return [];

        return subjectMembers(subject).map((member, index) => {
            const label = pickedMemberLabel(subject.form, member);
            const record =
                typeof member === 'object' && member !== null
                    ? (member as Record<string, unknown>)
                    : undefined;

            switch (subject.form) {
                case 'furni':
                    return {
                        key: String(index),
                        ...label,
                        hover:
                            typeof record?.furniId === 'number'
                                ? { objectId: record.furniId }
                                : undefined,
                    };
                case 'tiles':
                    return {
                        key: String(index),
                        ...label,
                        hover:
                            typeof record?.x === 'number' &&
                            typeof record.y === 'number'
                                ? { tile: { x: record.x, y: record.y } }
                                : undefined,
                    };
                case 'definition':
                    return {
                        key: String(index),
                        name: i18n.t('wired.pick.every', 'Every %name%', {
                            name: label.name,
                        }),
                        iconUrl: label.iconUrl,
                        hover: undefined,
                    };
                default:
                    return { key: String(index), ...label, hover: undefined };
            }
        });
    });

    // a piece or its kind: the switch shows where the field takes both and something is picked
    const offersEvery = $derived(
        forms.includes('furni') &&
            forms.includes('definition') &&
            (subject?.form === 'furni' || subject?.form === 'definition') &&
            members.length > 0,
    );
    const every = $derived(subject?.form === 'definition');

    const removeAt = (index: number) => {
        if (!subject) return;

        const next = withoutMember(subject, index);

        onchange(next === undefined ? undefined : writeSubject(next));
    };
</script>

<div class="subject">
    {#if allowsBinding && (options.length > 0 || current)}
        <select
            class="nitro-field"
            value={current}
            onchange={event => onchange({ binding: event.currentTarget.value })}
        >
            {#if !options.some(option => option.name === current)}
                <option value="">
                    {members.length > 0
                        ? i18n.t('wired.subject.picked', 'picked in the room')
                        : forms.length > 0
                          ? i18n.t(
                                'wired.subject.unset',
                                'pick in the room below, or choose…',
                            )
                          : i18n.t('wired.binding.unset', 'none')}
                </option>
            {/if}
            {#each options as option (option.name)}
                <option value={option.name}>{option.label}</option>
            {/each}
        </select>
    {:else if forms.length === 0}
        <span class="none"
            >{i18n.t('wired.binding.none', 'Nothing before this produces one')}</span
        >
    {/if}

    {#if subject?.form === 'players'}
        <span class="stale"
            >{i18n.t(
                'wired.subject.players',
                'Players picked by an older version; pick again in the room',
            )}</span
        >
    {/if}

    <WiredPickControl
        {instance}
        fieldName={field.name}
        {forms}
        {members}
        onremove={removeAt}
    />

    {#if offersEvery}
        <label class="every">
            <input
                type="checkbox"
                checked={every}
                onchange={event =>
                    onchange(asEveryOfKind(value, event.currentTarget.checked))}
            />
            <span>{i18n.t('wired.pick.everykind', 'Every piece of this kind')}</span>
        </label>
    {/if}
</div>

<style>
    .subject {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .none,
    .stale {
        color: rgb(255 255 255 / 0.5);
    }

    .stale {
        color: #ffb480;
        font-size: 10px;
    }

    .every {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        cursor: pointer;
    }

    .every input {
        margin: 0;
    }
</style>
