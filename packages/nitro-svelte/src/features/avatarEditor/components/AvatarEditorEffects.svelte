<script lang="ts">
    import { avatarEditorLayout as layout } from '../avatarEditorLayout.generated';
    import { avatarEditor as editor } from '../avatarEditor.state.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    const art = '/assets/flash/avatareditor/';
</script>

<ScrollArea class="h-full" aria-label="Effects">
    {#if !editor.effectsLoaded}<p role="status" class="p-3">
            Waiting for effects inventory...
        </p>{/if}
    <div
        class="grid justify-between"
        style:grid-template-columns={`repeat(auto-fill, ${layout.effect.width}px)`}
        style:grid-auto-rows={`${layout.effect.height}px`}
    >
        <button
            type="button"
            class="effect-cell relative grid place-items-center"
            aria-label="No effect"
            aria-pressed={editor.selectedEffect === -1}
            onclick={() => editor.selectEffect(-1)}
        >
            <img src="{art}clear-icon.png" alt="" />
        </button>
        {#each editor.effects as effect (effect.id)}
            {@const amount = effect.inactiveCount + (effect.secondsLeft >= 0 ? 1 : 0)}
            <button
                type="button"
                class="effect-cell relative grid place-items-center"
                title={i18n.t(`fx_${effect.id}`, `Effect ${effect.id}`)}
                aria-label={i18n.t(`fx_${effect.id}`, `Effect ${effect.id}`)}
                aria-pressed={editor.selectedEffect === effect.id}
                onclick={() => editor.selectEffect(effect.id)}
            >
                <img
                    src="{art}effects/{effect.id}.png"
                    alt=""
                    class="max-w-none"
                    loading="lazy"
                />
                {#if amount > 1}<span
                        class="absolute top-[2px] right-[2px] h-[14px] min-w-[18px] border border-[#ddd] bg-[#666] text-[10px] leading-[12px] text-[#eee]"
                        >{amount}</span
                    >{/if}
                {#if effect.isPermanent || effect.secondsLeft >= 0}
                    <span
                        class="absolute bottom-1 left-1 h-[5px] w-[42px] border border-[#ddd] bg-black"
                        ><span
                            class="block h-full bg-[#20bea0]"
                            style:width={`${effect.isPermanent ? 100 : Math.min(100, Math.max(0, (editor.remainingEffectSeconds(effect) / Math.max(1, effect.duration, effect.secondsLeft)) * 100))}%`}
                        ></span></span
                    >
                {/if}
            </button>
        {/each}
    </div>
</ScrollArea>

<style>
    .effect-cell::before {
        content: '';
        position: absolute;
        inset: 0;
        background: url('/assets/flash/avatareditor/parts-highlight.png') center
            no-repeat;
        opacity: 0;
    }
    .effect-cell:hover::before {
        opacity: 0.5;
    }
    .effect-cell[aria-pressed='true']::before {
        opacity: 1;
    }
    .effect-cell > img {
        position: relative;
    }
</style>
