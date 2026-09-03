<script lang="ts">
    import { NitroLogger } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

    import type { WiredBindingOption } from '../model/wiredBindings';
    import { bindingsFor } from '../model/wiredBindings';
    import { pickedMemberLabel } from '../model/wiredFurniLabel';
    import { readSubject, SUBJECT_PICK_FORMS, subjectMembers, withoutMember, writeSubject } from '../model/wiredSubject';
    import type { WiredField, WiredSubjectForm } from '../model/wiredVocabulary';
    import { wired } from '../wired.state.svelte';

    /*
     * What a block acts on (D-E28): said as a sentence when it is something the frame
     * already carries — "the player who triggered it" — or picked in the room right here,
     * the way a Habbo box owns its "select furni". A selection that does not exist yet can
     * be added from the field (D-E32) and comes back as its name. Which of those the field
     * takes is the schema's word.
     */
    type Props = {
        value: unknown;
        field: WiredField;
        label: string;
        offered: readonly WiredBindingOption[];
        onchange: (value: unknown) => void;
        /** the author wants a selection that is not on offer yet */
        onnew: () => void;
    };

    const { value, field, label, offered, onchange, onnew }: Props = $props();

    const subject = $derived(readSubject(value));
    const forms = $derived<readonly WiredSubjectForm[]>(field.subjectForms.length > 0 ? field.subjectForms : ['binding', ...SUBJECT_PICK_FORMS]);
    const allowsBinding = $derived(forms.includes('binding'));
    const pickForms = $derived(SUBJECT_PICK_FORMS.filter(form => forms.includes(form)));
    const options = $derived(bindingsFor(offered, field.bindingKinds));
    const current = $derived(subject?.form === 'binding' ? subject.name : '');
    const members = $derived(subject ? subjectMembers(subject).map((member, index) => ({ key: String(index), ...pickedMemberLabel(subject.form, member) })) : []);

    const buttonLabel = (form: WiredSubjectForm): string => {
        switch (form) {
            case 'tile':
                return i18n.t('wired.pick.tile', 'Pick a tile');
            case 'tiles':
                return i18n.t('wired.pick.tiles', 'Pick tiles');
            case 'players':
                return i18n.t('wired.pick.players', 'Pick players');
            case 'definition':
                return i18n.t('wired.pick.kind', 'Pick a kind');
            default:
                return i18n.t('wired.pick.furni', 'Select furni');
        }
    };

    const pick = (form: Exclude<WiredSubjectForm, 'binding'>) => {
        wired
            .pickSubject(form, label)
            .then(picked => {
                if (picked !== undefined) onchange(writeSubject(picked));
            })
            .catch((error: unknown) => NitroLogger.error('Wired pick failed', error));
    };

    const removeAt = (index: number) => {
        if (!subject) return;

        const next = withoutMember(subject, index);

        onchange(next === undefined ? undefined : writeSubject(next));
    };
</script>

<div class="subject">
    {#if allowsBinding && (options.length > 0 || current)}
        <select class="nitro-field" value={current} onchange={event => onchange({ binding: event.currentTarget.value })}>
            {#if !options.some(option => option.name === current)}
                <option value="">{members.length > 0 ? i18n.t('wired.subject.picked', 'picked in the room') : i18n.t('wired.binding.unset', 'none')}</option>
            {/if}
            {#each options as option (option.name)}
                <option value={option.name}>{option.label}</option>
            {/each}
        </select>
    {:else if pickForms.length === 0}
        <span class="none">{i18n.t('wired.binding.none', 'Nothing before this produces one')}</span>
    {/if}

    {#if members.length > 0}
        <div class="members">
            {#each members as member, index (member.key)}
                <span class="member">
                    {#if member.iconUrl}
                        <img src={member.iconUrl} alt="" />
                    {/if}
                    <span class="name">{member.name}</span>
                    <button type="button" class="remove" aria-label={i18n.t('generic.remove', 'Remove')} onclick={() => removeAt(index)}>×</button>
                </span>
            {/each}
        </div>
    {/if}

    <div class="buttons">
        {#each pickForms as form (form)}
            <button type="button" class="nitro-button" onclick={() => pick(form)}>{buttonLabel(form)}</button>
        {/each}
        {#if allowsBinding}
            <button type="button" class="nitro-button" onclick={onnew}>{i18n.t('wired.subject.new', 'New selection…')}</button>
        {/if}
    </div>
</div>

<style>
    .subject {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .none {
        color: rgb(255 255 255 / 0.5);
    }

    .members,
    .buttons {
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
