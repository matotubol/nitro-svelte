<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import SkinBackground from '#base/ui/surfaces/SkinBackground.svelte';
    import { skinBindings, skinVariables } from '#base/theme/skins/controls';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { groupLayouts } from './groupLayouts.generated';
    import { groupRegion } from './groupGeometry';
    export type EditorStep = 1 | 2 | 3 | 4 | 5;
    const {
        step,
        editing,
        onstep,
    }: { step: EditorStep; editing: boolean; onstep: (id: EditorStep) => void } =
        $props();
    const regions = groupLayouts.group_management_window.regions;
    const steps = [1, 2, 3, 4] as const;
    const tabs = $derived(
        ([1, 2, 3, 5] as const).map((id, index) => ({
            id,
            label: i18n.t(
                'group.edit.tab.' + id,
                ['Identity', 'Badge', 'Colors', 'Settings'][index],
            ),
        })),
    );
    const title = $derived(
        i18n.t(
            (editing ? 'group.edit.tabcaption.' : 'group.create.stepcaption.') + step,
            (editing
                ? [
                      'Group Identity',
                      'Group Badge',
                      'Group Colors',
                      '',
                      'Group Settings',
                  ]
                : [
                      'Group Identity',
                      "Create Your Group's Badge",
                      'Select Group Colors',
                      'Ready to Go!',
                  ])[step - 1],
        ),
    );
    const desc = $derived(
        i18n.t(
            (editing ? 'group.edit.tabdesc.' : 'group.create.stepdesc.') + step,
            (editing
                ? [
                      'Modify your Group identity',
                      'Redesign your Group Badge',
                      'Select new Group colors',
                      '',
                      'Modify your Group settings',
                  ]
                : [
                      'Describe Your Group Here',
                      'Wear it with pride :)',
                      'These colors can be used to customize your Group furniture',
                      'Purchase your Group',
                  ])[step - 1],
        ),
    );
</script>

<div
    class="header-fill"
    style:background-color={regions['header_cont/background1'].color}
    style={groupRegion(regions['header_cont/background1'])}
></div>
{#if !editing}
    {#each steps as n (n)}
        {@const box = regions[`header_cont/steps_header_cont/gcreate_${n}_0`]}
        {@const titleBox = regions[`header_cont/steps_header_cont/step_title_${n}`]}
        <img
            class="art"
            src={'/assets/flash/groups/gcreate_' +
                (n === 3 ? 2 : n) +
                '_' +
                Number(n === step) +
                '.png'}
            alt=""
            style={groupRegion(box)}
        />
        <div class="step-label" style={groupRegion(titleBox, 0, n === step ? -2 : 2)}>
            <FlashLabel
                {...layoutLabelProps(titleBox)}
                center
                text={i18n.t(
                    'group.create.steplabel.' + n,
                    n === 4 ? 'Buy Group' : 'Step ' + n,
                )}
                onloadfont={loadFlashFont}
            />
        </div>
    {/each}
    <img
        class="art"
        src="/assets/flash/groups/gcreate_icon_credit.png"
        alt=""
        style={groupRegion(
            regions['header_cont/steps_header_cont/gcreate_icon_credit'],
            0,
            step === 4 ? 6 : 10,
        )}
    />
{:else}
    <div
        role="tablist"
        class="tab-parent"
        style={groupRegion(regions.header_cont)}
        aria-label={i18n.t('group.edit.title', 'Modify Your Group')}
    >
        {#each tabs as tab (tab.id)}
            {@const field =
                regions[`header_cont/edit_guild_tab_context/edit_tab_${tab.id}`]}
            <button
                type="button"
                role="tab"
                class="skin-control"
                style:--skin-slice="5 5 0 5 fill"
                aria-selected={step === tab.id}
                data-skin-selected={step === tab.id}
                style={groupRegion(field) +
                    skinVariables('tabButton', field.style) +
                    ';' +
                    skinBindings('tabButton')}
                onclick={() => onstep(tab.id)}
            >
                <SkinBackground />
                <FlashLabel
                    {...layoutLabelProps(field)}
                    center
                    text={tab.label}
                    onloadfont={loadFlashFont}
                />
            </button>
        {/each}
    </div>
{/if}
<img
    class="art"
    src={'/assets/flash/groups/group_UI_' +
        ['identity', 'badge', 'colors', 'ready', 'ready'][step - 1] +
        '.png'}
    alt=""
    style={groupRegion(
        regions[`header_cont/header_pic_bitmap_step_${step}`],
        0,
        editing ? 0 : 36,
    )}
/>
<div
    class="caption title"
    style={groupRegion(regions['header_cont/header_caption_txt'], 0, editing ? -20 : 0)}
>
    <FlashLabel
        inline
        text={title}
        {...layoutLabelProps(regions['header_cont/header_caption_txt'])}
        onloadfont={loadFlashFont}
    />
</div>
<div
    class="caption"
    style={groupRegion(regions['header_cont/header_desc_txt'], 0, editing ? -20 : 0)}
>
    <FlashLabel
        text={desc}
        {...layoutLabelProps(regions['header_cont/header_desc_txt'])}
        maxLines={2}
        onloadfont={loadFlashFont}
    />
</div>

<style>
    .tab-parent {
        overflow: clip;
    }
    .header-fill {
        pointer-events: none;
    }
    .art {
        object-fit: fill;
        image-rendering: var(--ui-image-rendering);
        pointer-events: none;
    }
    .step-label {
        z-index: 1;
        pointer-events: none;
        padding-top: 2px;
    }
    .caption {
        padding: 2px 0;
        pointer-events: none;
    }
    .title {
        padding-top: 6px;
    }
</style>
