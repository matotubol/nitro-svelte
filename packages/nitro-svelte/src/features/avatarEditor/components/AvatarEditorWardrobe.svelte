<script lang="ts">
    import { avatarEditor as editor } from '../avatarEditor.state.svelte';
    import { avatarEditorLayout } from '../avatarEditorLayout.generated';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    const art = '/assets/flash/avatareditor/';
    const layout = avatarEditorLayout.wardrobe;
</script>

<div class="relative h-full border-l border-black/50">
    <h2 class="p-4 text-xs font-bold text-[#83827e]">
        {i18n.t('avatareditor.wardrobe.title', 'My wardrobe')}
    </h2>
    <ScrollArea
        style={regionStyle(layout, layout.columns)}
        class="rounded border border-[#aaa] bg-[#cbcbcb]"
    >
        {#if !editor.wardrobeLoaded}<p role="status" class="text-xs">
                Waiting for wardrobe...
            </p>{/if}
        <div
            class="grid grid-flow-col"
            style:grid-template-rows={`repeat(${layout.rows}, ${layout.slot.height}px)`}
            style:grid-auto-columns={`${layout.column.width}px`}
            style:gap={`${layout.spacing}px`}
        >
            {#each Array.from({ length: editor.slotCount }, (_, index) => index + 1) as slot (slot)}
                {@const outfit = editor.wardrobe[slot]}
                {@const enabled = editor.slotEnabled(slot)}
                <div
                    class="relative"
                    style:width={`${layout.slot.width}px`}
                    style:height={`${layout.slot.height}px`}
                    class:opacity-40={!enabled}
                    title={!enabled ? 'Habbo Club required' : `Outfit ${slot}`}
                >
                    <button
                        type="button"
                        style={regionStyle(layout.slot, layout.save)}
                        class="grid place-items-center disabled:opacity-30"
                        aria-label="Save outfit {slot}"
                        disabled={!enabled || !!editor.selectedNft}
                        onclick={() => editor.saveSlot(slot)}
                        ><img src="{art}wardrobe-save-arrow.png" alt="" /></button
                    >
                    <button
                        type="button"
                        style={regionStyle(layout.slot, layout.wear)}
                        class="grid place-items-center disabled:opacity-30"
                        aria-label="Wear outfit {slot}"
                        disabled={!enabled || !outfit}
                        onclick={() => editor.wearSlot(slot)}
                        ><img src="{art}wardrobe-wear-arrow.png" alt="" /></button
                    >
                    <button
                        type="button"
                        style={regionStyle(layout.slot, layout.preview)}
                        class="flex items-center justify-center overflow-hidden"
                        aria-label="Load outfit {slot}"
                        disabled={!enabled || !outfit}
                        onclick={() => editor.wearSlot(slot)}
                    >
                        {#if outfit}<AvatarImage
                                figure={outfit.figure}
                                gender={outfit.gender}
                                direction={4}
                                scale={0.5}
                                crop="avatar"
                                offsetY={0}
                                frame={layout.image}
                            />{:else}<img
                                src="{art}wardrobe-empty-slot.png"
                                alt="Empty slot"
                            />{/if}
                    </button>
                </div>
            {/each}
        </div>
    </ScrollArea>
</div>
