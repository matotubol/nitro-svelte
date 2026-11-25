<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';

    const {
        actions,
        compact = false,
    }: {
        actions: readonly { id: string; label: string; run: () => void }[];
        compact?: boolean;
    } = $props();
</script>

{#if actions.length}
    <div
        class={[
            'flex max-w-full flex-wrap',
            compact
                ? 'w-[250px] flex-row-reverse justify-start gap-[5px]'
                : 'justify-end gap-[10px]',
        ]}
    >
        {#each actions as action (action.id)}
            <Button
                variant={1}
                class="text-style-button-regular h-[25px] px-2"
                onclick={action.run}
            >
                <FlashLabel
                    text={action.label}
                    textStyle="regular"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    center
                />
            </Button>
        {/each}
    </div>
{/if}
