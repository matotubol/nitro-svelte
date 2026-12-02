<script lang="ts">
    import { GuildRightsLevel, GuildType } from '@nitrodevco/nitro-api';
    import { SELECTION_CONTROL_SKINS } from '#base/theme/skins/selectionControls';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { groupLayouts } from './groupLayouts.generated';
    import { groupRegion } from './groupGeometry';
    const {
        guildType,
        rightsLevel,
        onType,
        onRights,
    }: {
        guildType: GuildType;
        rightsLevel: GuildRightsLevel;
        onType: (v: GuildType) => void;
        onRights: (v: GuildRightsLevel) => void;
    } = $props();
    const r = groupLayouts.group_management_window.regions;
    const selector = 'step_cont_5/border2/border1/group_type_selector';
    const choices = [
        {
            v: GuildType.Regular,
            id: 'regular',
            label: 'text2',
            help: 'text4',
            name: 'Regular',
            description: 'Anyone can join.',
        },
        {
            v: GuildType.Exclusive,
            id: 'exclusive',
            label: 'text6',
            help: 'text8',
            name: 'Exclusive',
            description: 'Group Admins can approve membership requests.',
        },
        {
            v: GuildType.Private,
            id: 'private',
            label: 'text10',
            help: 'text12',
            name: 'Private',
            description: 'No members accepted at the moment.',
        },
    ] as const;
    const borders = [
        r['step_cont_5/border2'],
        r['step_cont_5/border2/border1'],
        r['step_cont_5/border4'],
        r['step_cont_5/border4/border1'],
    ];
    const checked = $derived(rightsLevel === GuildRightsLevel.Members);
</script>

{#each borders as border (border.absoluteX)}
    <div style={groupRegion(border)}>
        <Border
            variant={border.style}
            tint={'color' in border ? border.color : undefined}
            class="size-full"
        />
    </div>
{/each}
{#each [r['step_cont_5/guild_type'], r['step_cont_5/guild_rights']] as field (field.caption)}
    <div class="field" style={groupRegion(field)}>
        <FlashLabel
            {...layoutLabelProps(field)}
            text={i18n.t(
                field.caption,
                field === r['step_cont_5/guild_type'] ? 'Group Type' : 'Group rights',
            )}
            onloadfont={loadFlashFont}
        />
    </div>
{/each}
{#each choices as choice (choice.id)}
    {@const radio = r[`${selector}/rb_type_${choice.id}`]}
    {@const name = r[`${selector}/${choice.label}`]}
    {@const help = r[`${selector}/${choice.help}`]}
    {@const icon = r[`${selector}/grouptype_region_${choice.v}`]}
    <input
        type="radio"
        name="guildType"
        id={'guild-type-' + choice.id}
        value={choice.v}
        checked={guildType === choice.v}
        onchange={() => onType(choice.v)}
        style={groupRegion(radio)}
        style:background-image={SELECTION_CONTROL_SKINS.radio.image}
        style:background-position={(guildType === choice.v
            ? SELECTION_CONTROL_SKINS.radio.selectedX
            : 0) + 'px 0'}
    />
    <label for={'guild-type-' + choice.id} class="field" style={groupRegion(name)}
        ><FlashLabel
            {...layoutLabelProps(name)}
            text={i18n.t(name.caption, choice.name)}
            onloadfont={loadFlashFont}
        /></label
    >
    <img
        alt=""
        style={groupRegion(icon)}
        src={'/assets/flash/groups/icons/grouptype_icon_' + choice.v + '.png'}
    />
    <div class="field" style={groupRegion(help)}>
        <FlashLabel
            {...layoutLabelProps(help)}
            text={i18n.t(help.caption, choice.description)}
            onloadfont={loadFlashFont}
        />
    </div>
{/each}
<input
    id="guild-member-rights"
    type="checkbox"
    {checked}
    onchange={event =>
        onRights(
            event.currentTarget.checked
                ? GuildRightsLevel.Members
                : GuildRightsLevel.Admins,
        )}
    style={groupRegion(r['step_cont_5/border4/border1/cb_member_rights'])}
    style:background-image={SELECTION_CONTROL_SKINS.checkbox.image}
    style:background-position={(checked
        ? SELECTION_CONTROL_SKINS.checkbox.selectedX
        : 0) + 'px 0'}
/>
<label
    for="guild-member-rights"
    class="field"
    style={groupRegion(r['step_cont_5/border4/border1/text2'])}
    ><FlashLabel
        {...layoutLabelProps(r['step_cont_5/border4/border1/text2'])}
        text={i18n.t('group.edit.settings.rights.members.label', 'Members')}
        onloadfont={loadFlashFont}
    /></label
>
<div class="field" style={groupRegion(r['step_cont_5/border4/border1/text3'])}>
    <FlashLabel
        {...layoutLabelProps(r['step_cont_5/border4/border1/text3'])}
        text={i18n.t(
            'group.edit.settings.rights.members.help',
            'All Group members can decorate. If unchecked only Admins and room owner can decorate.',
        )}
        onloadfont={loadFlashFont}
    />
</div>

<style>
    input {
        appearance: none;
        cursor: pointer;
        margin: 0;
        border: 0;
        border-radius: 0;
        padding: 0;
        background-color: transparent;
        background-repeat: no-repeat;
        box-shadow: none;
        image-rendering: var(--ui-image-rendering);
    }
    input:focus-visible {
        outline: 1px dotted black;
    }
    .field {
        padding: 2px;
        overflow: hidden;
    }
    label {
        cursor: pointer;
    }
    img {
        image-rendering: var(--ui-image-rendering);
    }
</style>
