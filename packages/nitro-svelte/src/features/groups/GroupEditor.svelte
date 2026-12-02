<script lang="ts">
    import { untrack } from 'svelte';
    import {
        GuildRightsLevel,
        GuildType,
        type GuildBadgePart,
    } from '@nitrodevco/nitro-api';
    import type {
        GuildCreationInfoMessageType,
        GuildEditInfoMessageType,
        GuildEditorDataMessageType,
    } from '@nitrodevco/nitro-packets';
    import { user } from '#base/features/user/api';
    import { openRoomCreator } from '#base/features/navigator/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Select from '#base/ui/controls/Select.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { groups } from './groups.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { matchingGroupColor } from './groupBadge';
    import GroupInput from './GroupInput.svelte';
    import AlertDialog from '#base/ui/windows/AlertDialog.svelte';
    import GroupSettings from './GroupSettings.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import GroupColors from './GroupColors.svelte';
    import GroupBadgeEditor from './GroupBadgeEditor.svelte';
    import GroupBadge from './GroupBadge.svelte';
    import GroupEditorHeader, { type EditorStep } from './GroupEditorHeader.svelte';
    import GroupColorPreview from './GroupColorPreview.svelte';
    import { groupRegion } from './groupGeometry';
    import { groupLayouts } from './groupLayouts.generated';
    const {
        source,
        editor,
        onclose,
    }: {
        source: GuildCreationInfoMessageType | GuildEditInfoMessageType;
        editor: GuildEditorDataMessageType;
        onclose: () => void;
    } = $props();
    const r = groupLayouts.group_management_window.regions;
    const edit = $derived('guildId' in source ? source : undefined);
    const creation = $derived('costInCredits' in source ? source : undefined);
    const needsClub = $derived(creation?.needsClub ?? user.clubLevel === 0);
    let seededColors = false;
    let step = $state<EditorStep>(1);
    let nextAfterSave = $state<EditorStep | 'close'>();
    let notice = $state<{ title: string; message: string }>();
    let warnedRoom = 0;
    function validation(key: string, message: string) {
        notice = {
            title: i18n.t('group.edit.error.title', 'Error editing Group'),
            message: i18n.t(key, message),
        };
    }
    let name = $state(untrack(() => edit?.name ?? ''));
    let description = $state(untrack(() => edit?.description ?? ''));
    let roomId = $state(untrack(() => edit?.roomId ?? 0));
    let primary = $state(
        untrack(() => edit?.primaryColorId ?? editor.primaryColors.at(0)?.colorId ?? 0),
    );
    let secondary = $state(
        untrack(
            () => edit?.secondaryColorId ?? editor.secondaryColors.at(0)?.colorId ?? 0,
        ),
    );
    let guildType = $state(untrack(() => edit?.guildType ?? GuildType.Regular));
    let rightsLevel = $state(
        untrack(() => edit?.rightsLevel ?? GuildRightsLevel.Owner),
    );
    function initialLayers(): GuildBadgePart[] {
        return Array.from(
            { length: 5 },
            (_, index) =>
                source.badgeParts.at(index) ?? {
                    partId: index === 0 ? (editor.baseParts.at(0)?.partId ?? 0) : 0,
                    colorId: editor.badgeColors.at(0)?.colorId ?? 0,
                    position: 0,
                },
        );
    }
    let layers = $state.raw(untrack(initialLayers));
    const parts = $derived(layers.filter(layer => layer.partId > 0));
    const primaryHex = $derived(
        editor.primaryColors.find(color => color.colorId === primary)?.color ??
            'ffffff',
    );
    const secondaryHex = $derived(
        editor.secondaryColors.find(color => color.colorId === secondary)?.color ??
            'ffffff',
    );
    const room = $derived(source.ownedRooms.find(room => room.roomId === roomId));
    const invalid = $derived(
        (step === 1 && (!name.trim() || (!!creation && !room))) ||
            (step === 2 && !parts.length) ||
            (step === 3 && (!primary || !secondary)),
    );
    const roomOptions = $derived([
        {
            value: 0,
            label: i18n.t('group.edit.base.select.room', 'Select Group homeroom'),
        },
        ...source.ownedRooms.map(r => ({ value: r.roomId, label: r.name })),
    ]);
    function go(next: EditorStep | 'close') {
        if (next === 'close') onclose();
        else {
            step = next;
        }
    }
    function changeStep(next: EditorStep | 'close') {
        if (groups.pending || next === step) return;
        if (!edit) {
            go(next);
            return;
        }
        if (invalid && next !== 'close') return;
        if (
            step === 1 &&
            name.trim() &&
            (name !== edit.name || description !== edit.description)
        )
            groups.saveIdentity(name, description);
        else if (
            step === 2 &&
            JSON.stringify(parts) !== JSON.stringify(edit.badgeParts)
        )
            groups.saveBadge(parts);
        else if (
            step === 3 &&
            (primary !== edit.primaryColorId || secondary !== edit.secondaryColorId)
        )
            groups.saveColors(primary, secondary);
        else if (
            step === 5 &&
            (guildType !== edit.guildType || rightsLevel !== edit.rightsLevel)
        )
            groups.saveSettings(guildType, rightsLevel);
        if (untrack(() => groups.pending)) nextAfterSave = next;
        else go(next);
    }
    export function requestClose() {
        changeStep('close');
    }
    $effect(() => {
        const target = nextAfterSave;
        if (target !== undefined && !groups.pending) {
            nextAfterSave = undefined;
            if (!groups.actionError) untrack(() => go(target));
        }
    });
    const nextStep = () => {
        if (invalid) {
            if (step === 1)
                validation(
                    'group.edit.error.no.name.or.room.selected',
                    'You cannot leave the Group name or homeroom empty.',
                );
            else if (step === 3)
                validation(
                    'group.edit.error.no.color.selected',
                    'Select a primary and secondary color.',
                );
            return;
        }
        switch (step) {
            case 1:
                if (room?.hasControllers && warnedRoom !== room.roomId) {
                    warnedRoom = room.roomId;
                    notice = {
                        title: i18n.t('group.edit.error.warning', 'Warning'),
                        message: i18n.t(
                            'group.edit.error.controllers',
                            'Group decoration rights will replace this room�s existing rights. Continue?',
                        ),
                    };
                } else changeStep(2);
                break;
            case 2:
                if (!seededColors) {
                    primary = matchingGroupColor(
                        parts.at(-1)?.colorId,
                        editor.badgeColors,
                        editor.primaryColors,
                    );
                    secondary = matchingGroupColor(
                        parts.at(0)?.colorId,
                        editor.badgeColors,
                        editor.secondaryColors,
                    );
                    seededColors = true;
                }
                changeStep(3);
                break;
            case 3:
                changeStep(4);
                break;
        }
    };
</script>

{#snippet label(key: keyof typeof r, text: string, center = false)}
    <FlashLabel
        {...layoutLabelProps(r[key])}
        {center}
        {text}
        onloadfont={loadFlashFont}
    />
{/snippet}
{#snippet selectLabel(value: string)}
    <FlashLabel text={value} textStyle="u_regular" onloadfont={loadFlashFont} />
{/snippet}
{#snippet frame(key: keyof typeof r, inset: keyof typeof r)}
    <div style={groupRegion(r[key])}><Border variant={0} class="size-full" /></div>
    <div style={groupRegion(r[inset])}>
        <Border variant={3} tint="#e9e9e1" class="size-full" />
    </div>
{/snippet}
<fieldset class="sheet" disabled={!!groups.pending || !!edit?.locked}>
    <GroupEditorHeader {step} editing={!!edit} onstep={changeStep} />
    {#if step === 1}
        {#if edit}
            {@render frame(
                'step_cont_1/step_1_badge',
                'step_cont_1/step_1_badge/border1',
            )}
            <div style={groupRegion(r['step_cont_1/step_1_badge/group_logo'])}>
                <GroupBadge code={edit.badgeCode} />
            </div>
            <button
                type="button"
                class="link"
                style={groupRegion(r['step_cont_1/step_1_members_region'])}
                onclick={() => groups.openMembers()}
                >{@render label(
                    'step_cont_1/step_1_members_region/step_1_members_txt',
                    i18n.t('group.membercount', 'Members: %totalMembers%', {
                        totalMembers: String(edit.memberCount),
                    }),
                )}</button
            >
        {/if}
        <label for="group-name" style={groupRegion(r['step_cont_1/name_label'])}
            >{@render label(
                'step_cont_1/name_label',
                i18n.t('group.edit.name', 'Name of Your Group:'),
            )}</label
        >
        <GroupInput
            field={r['step_cont_1/name_txt']}
            id="group-name"
            value={name}
            onchange={v => (name = v)}
        />

        <label for="group-description" style={groupRegion(r['step_cont_1/desc_label'])}
            >{@render label(
                'step_cont_1/desc_label',
                i18n.t('group.edit.desc', 'Give Your Group a Description'),
            )}</label
        >
        <GroupInput
            field={r['step_cont_1/desc_txt']}
            id="group-description"
            value={description}
            onchange={v => (description = v)}
        />
        {#if creation}
            <div
                class="identity-label"
                style={groupRegion(r['step_cont_1/base_label'])}
            >
                {@render label(
                    'step_cont_1/base_label',
                    i18n.t('group.edit.base', 'Choose a homeroom for Your Group'),
                )}
            </div>
            <div style={groupRegion(r['step_cont_1/base_dropmenu'])}>
                <Select
                    variant={r['step_cont_1/base_dropmenu'].style}
                    labelContent={selectLabel}
                    label={i18n.t(
                        'group.edit.base.select.room',
                        'Select Group homeroom',
                    )}
                    options={roomOptions}
                    value={roomId}
                    onchange={v => (roomId = v)}
                />
            </div>
            <div class="text-field" style={groupRegion(r['step_cont_1/base_warning'])}>
                {@render label(
                    'step_cont_1/base_warning',
                    i18n.t(
                        'group.edit.base.warning',
                        'Choose your homeroom carefully. It cannot be changed later.',
                    ),
                )}
            </div>
            <button
                type="button"
                class="link"
                style={groupRegion(r['step_cont_1/create_room_link_region'])}
                onclick={openRoomCreator}
                >{@render label(
                    'step_cont_1/create_room_link_region/create_room_link_txt',
                    i18n.t(
                        'group.createroom',
                        'No suitable room found? Click here to create a new one!',
                    ),
                )}</button
            >
        {/if}
    {:else if step === 2}
        <div style={groupRegion(r.step_cont_2)}>
            <GroupBadgeEditor {editor} {layers} onchange={value => (layers = value)} />
        </div>
        {#if edit}<Button
                family="buttonThick"
                variant={3}
                style={groupRegion(r.reset_badge)}
                onclick={() => (layers = initialLayers())}
                >{@render label(
                    'reset_badge',
                    i18n.t('group.edit.reset.badge', 'Reset'),
                    true,
                )}</Button
            >{/if}
    {:else if step === 3}
        <div class="text-field" style={groupRegion(r['step_cont_3/label_guild_color'])}>
            {@render label(
                'step_cont_3/label_guild_color',
                i18n.t('group.edit.color.guild.color', 'Group Color'),
            )}
        </div>
        <GroupColorPreview
            primary={primaryHex}
            secondary={secondaryHex}
            confirm={false}
        />
        <div style={groupRegion(r['step_cont_3/label_primary'])}>
            {@render label(
                'step_cont_3/label_primary',
                i18n.t('group.edit.color.primary.color', 'Primary Color'),
            )}
        </div>
        <div style={groupRegion(r['step_cont_3/label_secondary'])}>
            {@render label(
                'step_cont_3/label_secondary',
                i18n.t('group.edit.color.secondary.color', 'Secondary Color'),
            )}
        </div>
        <div style={groupRegion(r['step_cont_3/border'])}>
            <Border variant={3} tint="#bebba5" class="size-full" />
        </div>
        <div style={groupRegion(r['step_cont_3/border_6'])}>
            <Border variant={3} tint="#bebba5" class="size-full" />
        </div>
        <div style={groupRegion(r['step_cont_3/border/guild_primary_color_selector'])}>
            <GroupColors
                label={i18n.t('group.edit.color.primary.color', 'Primary Color')}
                colors={editor.primaryColors}
                value={primary}
                onchange={v => (primary = v)}
            />
        </div>
        <div
            style={groupRegion(
                r['step_cont_3/border_6/guild_secondary_color_selector'],
            )}
        >
            <GroupColors
                label={i18n.t('group.edit.color.secondary.color', 'Secondary Color')}
                colors={editor.secondaryColors}
                value={secondary}
                onchange={v => (secondary = v)}
            />
        </div>
        {#if edit}<Button
                family="buttonThick"
                variant={3}
                style={groupRegion(r.reset_colors)}
                onclick={() => {
                    primary = edit.primaryColorId;
                    secondary = edit.secondaryColorId;
                }}
                >{@render label(
                    'reset_colors',
                    i18n.t('group.edit.reset.color', 'Reset'),
                    true,
                )}</Button
            >{/if}
    {:else if step === 4 && creation}
        <div
            class="text-field"
            style={groupRegion(r['step_cont_4/confirmation_caption'])}
        >
            {@render label('step_cont_4/confirmation_caption', name)}
        </div>
        <div class="text-field" style={groupRegion(r['step_cont_4/confirmation_desc'])}>
            {@render label(
                'step_cont_4/confirmation_desc',
                i18n
                    .t(
                        'group.create.confirm.info',
                        'Once you purchase this group, you can invite members and give rights in your homeroom.',
                    )
                    .replace(/<br\s*\/?\s*>/gi, '\n')
                    .trim(),
            )}
        </div>
        <div style={groupRegion(r['step_cont_4/guild_badge_txt'])}>
            {@render label(
                'step_cont_4/guild_badge_txt',
                i18n.t('group.create.confirm.guildbadge', 'Group Badge'),
            )}
        </div>
        {@render frame('step_cont_4/badge_border', 'step_cont_4/badge_border/border1')}
        <div style={groupRegion(r['step_cont_4/badge_border/badge_preview_image'])}>
            <GroupBadge {parts} />
        </div>
        <div style={groupRegion(r['step_cont_4/guild_colors_txt'])}>
            {@render label(
                'step_cont_4/guild_colors_txt',
                i18n.t('group.create.confirm.guildcolors', 'Group Colors'),
            )}
        </div>
        <GroupColorPreview primary={primaryHex} secondary={secondaryHex} confirm />
        {#if needsClub}
            <div style={groupRegion(r['step_cont_4/vip_required_border'])}>
                <Border variant={0} tint="#cc0000" class="size-full" />
            </div>
            <span
                class="habbo-icon icon-hc-small"
                style={groupRegion(r['step_cont_4/vip_required_border/vip_icon'])}
            ></span>
            <div
                style={groupRegion(
                    r['step_cont_4/vip_required_border/vip_required_txt'],
                )}
            >
                <FlashLabel
                    text={i18n.t(
                        'group.create.confirm.viprequired',
                        'HC membership required',
                    )}
                    {...layoutLabelProps(
                        r['step_cont_4/vip_required_border/vip_required_txt'],
                    )}
                    onloadfont={loadFlashFont}
                />
            </div>
            <div style={groupRegion(r['step_cont_4/vip_required_border/get_vip_txt'])}>
                <FlashLabel
                    text={i18n.t(
                        'group.create.confirm.getvip',
                        'Click here to get it.',
                    )}
                    {...layoutLabelProps(
                        r['step_cont_4/vip_required_border/get_vip_txt'],
                    )}
                    onloadfont={loadFlashFont}
                />
            </div>
            <button
                type="button"
                class="club-link"
                style={groupRegion(
                    r['step_cont_4/vip_required_border/vip_required_region'],
                )}
                aria-label={i18n.t(
                    'group.create.confirm.viprequired',
                    'HC membership required',
                ) +
                    ' � ' +
                    i18n.t('group.create.confirm.getvip', 'Click here to get it.')}
                onclick={() => windows.show('hcCenter')}
            ></button>
        {/if}
    {:else if step === 5 && edit}
        <GroupSettings
            {guildType}
            {rightsLevel}
            onType={v => (guildType = v)}
            onRights={v => (rightsLevel = v)}
        />
    {/if}
    {#if creation}
        <button
            type="button"
            class="link back"
            style={groupRegion(r['footer_cont/previous_step_link_region'])}
            onclick={() => {
                if (step === 1) requestClose();
                else if (step === 2) changeStep(1);
                else if (step === 3) changeStep(2);
                else changeStep(3);
            }}
        >
            {@render label(
                step === 1
                    ? 'footer_cont/cancel_link_region/cancel_link'
                    : 'footer_cont/previous_step_link_region/previous_step_link',
                step === 1
                    ? i18n.t('cancel', 'Cancel')
                    : i18n.t('group.create.previousstep', '<< Back'),
            )}
        </button>
        {#if step !== 4}
            <Button
                family="buttonThick"
                variant={3}
                style={groupRegion(r['footer_cont/next_step_button'])}
                onclick={nextStep}
                >{@render label(
                    'footer_cont/next_step_button',
                    i18n.t('group.create.nextstep', 'Next Step >>'),
                    true,
                )}</Button
            >
        {:else}
            <div style={groupRegion(r['footer_cont/buy_border'])}>
                <Border
                    variant={0}
                    tint={needsClub ? '#aaaaaa' : '#ffc300'}
                    class="size-full"
                />
            </div>
            <div
                class="credit"
                style={groupRegion(r['footer_cont/buy_border/buy_credit_icon'])}
            ></div>
            <div
                class="text-field"
                style={groupRegion(r['footer_cont/buy_border/buy_txt'])}
            >
                {@render label(
                    'footer_cont/buy_border/buy_txt',
                    i18n.t(
                        'group.create.confirm.buyinfo',
                        'Create a group for %amount% credits',
                        { amount: String(creation.costInCredits) },
                    ),
                )}
            </div>
            <Button
                family="buttonThick"
                variant={3}
                style={groupRegion(r['footer_cont/buy_border/buy_button'])}
                disabled={needsClub}
                onclick={() =>
                    groups.purchase({
                        name,
                        description,
                        roomId,
                        primaryColorId: primary,
                        secondaryColorId: secondary,
                        badgeParts: parts,
                    })}
                >{@render label(
                    'footer_cont/buy_border/buy_button',
                    i18n.t('group.create.confirm.buy', 'Purchase'),
                    true,
                )}</Button
            >
        {/if}
    {/if}
</fieldset>
{#if notice}
    <AlertDialog
        title={notice.title}
        message={notice.message}
        onclose={() => (notice = undefined)}
    />
{:else if edit?.locked}
    <AlertDialog
        title={i18n.t('group.edit.error.title', 'Error editing Group')}
        message={edit.lockReason}
        {onclose}
    />
{/if}

<style>
    .sheet {
        position: relative;
        width: 392px;
        height: 455px;
        border: 0;
        padding: 0;
        margin: 0;
        color: #000;
        min-inline-size: 0;
        isolation: isolate;
    }
    .text-field,
    label[for],
    .identity-label {
        padding: 2px;
    }
    label[for],
    .identity-label {
        white-space: nowrap;
        width: max-content !important;
        pointer-events: none;
    }
    .link {
        padding: 2px;
        border: 0;
        background: none;
        text-decoration: none;
        text-align: left;
        cursor: pointer;
        font:
            12px Ubuntu,
            sans-serif;
        color: #000;
    }
    .back {
        padding: 0 0 2px 4px;
    }
    .club-link {
        cursor: pointer;
        background: transparent;
        border: 0;
    }
    .credit {
        background: url('/assets/flash/groups/gcreate_icon_credit.png') no-repeat;
    }
</style>
