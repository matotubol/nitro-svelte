<script lang="ts">
    import { innerWidth, innerHeight } from 'svelte/reactivity/window';
    import { clothing } from '#base/features/clothing/clothing.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { clothingLayout as layout } from './clothingLayout.generated';

    const request = $derived(clothing.dialog);
</script>

{#if request}
    <FloatingPanel
        id="clothing"
        variant={3}
        title={i18n.t('useproduct.widget.title.bind_clothing', 'Use Clothing', {
            name: request.name,
        })}
        width={layout.frame.width}
        height={layout.frame.height}
        initialX={Math.max(0, ((innerWidth.current ?? 1024) - layout.frame.width) / 2)}
        initialY={Math.max(0, ((innerHeight.current ?? 768) - layout.frame.height) / 2)}
        contentHorizontalInset={1}
        contentTopInset={31}
        contentBottomInset={9}
        onclose={() => clothing.close()}
    >
        <div
            class="relative text-[13px] leading-[15px] text-black"
            style={`width:${layout.width}px;height:${layout.height}px`}
        >
            <div style={regionStyle(layout, layout.regions.avatar_preview)}>
                <AvatarImage
                    figure={request.figure}
                    gender={request.gender}
                    direction={4}
                    offsetY={0}
                    frame={layout.regions.avatar_preview}
                />
            </div>
            <div style={regionStyle(layout, layout.regions.description)}>
                {i18n.t(
                    'useproduct.widget.text.bind_clothing',
                    'Using this furni will unlock the clothing in your Avatar Editor forever!',
                    { productName: request.name },
                )}
            </div>
            <div class="italic" style={regionStyle(layout, layout.regions.info)}>
                {i18n.t(
                    'useproduct.widget.info.bind_clothing',
                    'Note: You can only use this once!',
                )}
            </div>
            <div style={regionStyle(layout, layout.regions.save_button)}>
                <Button
                    family="buttonThick"
                    variant={3}
                    class="h-full w-full font-bold"
                    onclick={() => clothing.confirm()}
                >
                    {i18n.t('useproduct.widget.bind_clothing', 'Use & Bind Clothing')}
                </Button>
            </div>
            <button
                type="button"
                class="cursor-pointer underline"
                style={regionStyle(layout, layout.regions.cancel_text)}
                onclick={() => clothing.close()}
            >
                {i18n.t('useproduct.widget.cancel', 'Cancel')}
            </button>
        </div>
    </FloatingPanel>
{/if}
