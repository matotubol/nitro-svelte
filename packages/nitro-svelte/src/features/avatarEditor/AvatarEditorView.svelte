<script lang="ts">
    import { AvatarGenderType } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { socket } from '#base/runtime/net/socket.svelte';
    import { user } from '#base/features/user/api';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import TabStrip from '#base/ui/controls/TabStrip.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import { avatarEditor as editor } from './avatarEditor.state.svelte';
    import { registerAvatarEditorWindowHandlers } from './handlers/register.svelte';
    import {
        AvatarEditorCategory,
        avatarEditorCategories,
        avatarEditorPartLabels,
    } from './avatarEditorCategory';
    import { avatarEditorLayout as layout } from './avatarEditorLayout.generated';
    import AvatarEditorClothing from './components/AvatarEditorClothing.svelte';
    import AvatarEditorWardrobe from './components/AvatarEditorWardrobe.svelte';
    import AvatarEditorOutfits from './components/AvatarEditorOutfits.svelte';
    import AvatarEditorEffects from './components/AvatarEditorEffects.svelte';
    import AvatarEditorEffectStatus from './components/AvatarEditorEffectStatus.svelte';
    registerAvatarEditorWindowHandlers();
    const art = '/assets/flash/avatareditor/';
    let hoveredPart = $state('');
    const category = $derived(
        avatarEditorCategories.find(category => category.id === editor.category),
    );
    const subcategory = $derived(
        editor.category in layout.subcategories
            ? layout.subcategories[editor.category as keyof typeof layout.subcategories]
            : undefined,
    );
    const tabs = $derived(
        avatarEditorCategories.map(category => ({
            id: category.id,
            label: i18n.t(`avatareditor.category.${category.id}`, category.label),
            icon: `${art}${category.id}-tab-icon.png`,
            iconFrame: layout.tabs.find(tab => tab.id === category.id)?.iconFrame,
        })),
    );
</script>

<FloatingPanel
    id="avatarEditor"
    title={i18n.t('avatareditor.title', 'Change looks')}
    initialX={150}
    initialY={60}
    variant={3}
    width={layout.width + (editor.wardrobeOpen ? layout.wardrobeWidth : 0)}
    height={layout.height + layout.frame.top + layout.frame.bottom}
    edgeToEdge
    contentTopInset={layout.frame.top}
    contentBottomInset={layout.frame.bottom}
    contentClass="text-black text-[12px]"
>
    <div class="relative h-full w-full">
        <div
            style={regionStyle(layout, layout.regions.heading)}
            style:background-color={layout.headingColor}
            class="text-white"
        >
            <div
                style={regionStyle(layout.regions.heading, {
                    ...layout.headingText,
                    x: layout.headingText.x - layout.regions.heading.x,
                })}
                class="text-center text-[28px] leading-[35px]"
            >
                {user.name || i18n.t('avatareditor.title', 'Change looks')}
            </div>
        </div>
        {#if editor.category === AvatarEditorCategory.Effects}<AvatarEditorEffectStatus
            />{/if}
        {#if editor.category === AvatarEditorCategory.Effects}
            <Button
                style={regionStyle(layout, layout.effectsShop)}
                family="buttonThick"
                variant={6}
                tint="#00aa00"
                class="font-bold"
                onclick={() => editor.openEffectsShop()}
                >{i18n.t('avatareditor.effects.shop', 'Get more effects')}</Button
            >
        {/if}
        <Button
            style={regionStyle(layout, layout.regions.wardrobeButton)}
            variant={3}
            aria-label="Wardrobe"
            aria-expanded={editor.wardrobeOpen}
            onclick={() => editor.selectCategory(AvatarEditorCategory.Wardrobe)}
            ><img src="{art}wardrobe-tab-icon.png" alt="" class="mx-auto" /></Button
        >
        <div style={regionStyle(layout, layout.regions.tabs)}>
            <TabStrip
                {tabs}
                selected={editor.category}
                onselect={(category: AvatarEditorCategory) =>
                    editor.selectCategory(category)}
                label="Avatar categories"
                variant={3}
                itemWidth={layout.tabs[0].width}
                itemHeight={layout.tabs[0].height}
                gap={0}
                inset={0}
            />
        </div>
        <div
            style={regionStyle(
                layout,
                subcategory ??
                    (editor.category === AvatarEditorCategory.Effects
                        ? layout.effectsHeading
                        : layout.regions.categories),
            )}
            class="flex items-center gap-1"
        >
            {#if editor.category === AvatarEditorCategory.Generic}
                {#each [AvatarGenderType.Male, AvatarGenderType.Female] as gender, index (gender)}
                    {@const name = gender === AvatarGenderType.Male ? 'male' : 'female'}
                    <button
                        type="button"
                        style={regionStyle(
                            layout.subcategories.generic,
                            layout.subcategories.generic.items[index],
                        )}
                        class="grid place-items-center"
                        aria-label={name}
                        aria-pressed={editor.gender === gender}
                        onclick={() => editor.selectGender(gender)}
                        ><img
                            src="{art}{name}{editor.gender === gender
                                ? '-selected'
                                : ''}-icon.png"
                            alt=""
                        /></button
                    >
                {/each}
            {:else if category?.parts.length}
                {#each category.parts as part, index (part)}
                    <button
                        type="button"
                        style={subcategory
                            ? regionStyle(subcategory, subcategory.items[index])
                            : undefined}
                        class="grid place-items-center"
                        aria-label={avatarEditorPartLabels[part]}
                        title={avatarEditorPartLabels[part]}
                        onpointerenter={() => {
                            hoveredPart = part;
                        }}
                        onpointerleave={() => {
                            hoveredPart = '';
                        }}
                        aria-pressed={editor.partType === part}
                        onclick={() => editor.selectPartType(part)}
                        ><img
                            src="{art}{part}{editor.partType === part ||
                            hoveredPart === part
                                ? '-selected'
                                : ''}-icon.png"
                            alt=""
                        /></button
                    >
                {/each}
            {:else if editor.category === AvatarEditorCategory.Effects}
                <span
                    style={regionStyle(layout.effectsHeading, layout.effectsIcon)}
                    class="grid place-items-center"
                    ><img src="{art}effects-icon.png" alt="" class="max-w-none" /></span
                >
                <h2
                    style={regionStyle(layout.effectsHeading, layout.effectsTitle)}
                    class="text-[20px] font-bold"
                >
                    {i18n.t('inventory.effects', 'Effects')}
                </h2>
            {:else}<h2 class="text-lg font-bold">{category?.label}</h2>{/if}
        </div>
        {#if category?.parts.length}<AvatarEditorClothing />
        {:else}<div
                style={regionStyle(layout, {
                    ...layout.regions.parts,
                    height:
                        layout.regions.palette0.y +
                        layout.regions.palette0.height -
                        layout.regions.parts.y,
                })}
            >
                {#if editor.category === AvatarEditorCategory.Effects}<AvatarEditorEffects
                    />{:else}<AvatarEditorOutfits />{/if}
            </div>{/if}
        <div
            style={regionStyle(layout, layout.regions.preview)}
            class="flex items-center justify-center overflow-hidden"
        >
            <AvatarImage
                figure={editor.figure}
                gender={editor.gender}
                direction={editor.direction}
                scale={layout.previewScale}
                crop="imager"
                offsetY={0}
                frame={layout.regions.preview}
                effectId={editor.selectedEffect}
            />
        </div>
        <button
            type="button"
            style={regionStyle(layout, layout.regions.rotate)}
            aria-label="Rotate avatar"
            onclick={() => editor.rotate()}
            ><img src="{art}rotate-avatar-icon.png" alt="" /></button
        >
        {#if editor.selectedNft}<div
                style={regionStyle(layout, layout.collectibleInfo)}
                class="truncate bg-[#454545] px-1 text-center text-[10px] text-[#ff8823]"
                title={editor.selectedNft.contractKey}
            >
                {editor.selectedNft.contractKey} #{editor.selectedNft.tokenId}
            </div>{/if}
        <Button
            style={regionStyle(layout, layout.regions.save)}
            family="buttonThick"
            variant={3}
            class="font-bold"
            disabled={socket.phase !== 'ready' ||
                !editor.figure ||
                user.info.accountSafetyLocked}
            onclick={() => editor.save()}
            >{i18n.t('avatareditor.save', 'Save changes')}</Button
        >
        {#if editor.status}<p
                role="status"
                class="absolute inset-x-2 bottom-0 bg-white text-[11px]"
            >
                {editor.status}
            </p>{/if}
        {#if editor.wardrobeOpen}<div
                style={regionStyle(layout, layout.regions.wardrobe)}
            >
                <AvatarEditorWardrobe />
            </div>{/if}
    </div>
</FloatingPanel>
