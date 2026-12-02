<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { avatarEditor as editor } from '../avatarEditor.state.svelte';
    import { avatarEditorLayout as layout } from '../avatarEditorLayout.generated';
    const selected = $derived(
        editor.effects.find(effect => effect.id === editor.selectedEffect),
    );
    const seconds = $derived(selected ? editor.remainingEffectSeconds(selected) : 0);
</script>

{#if selected}
    <div
        style={regionStyle(layout, layout.effectName)}
        class="truncate text-center text-xs text-[#666]"
    >
        {i18n.t(`fx_${selected.id}`, `Effect ${selected.id}`)}
    </div>
    <div
        style={regionStyle(layout, layout.effectTime)}
        class="text-center text-xs text-[#666]"
    >
        {selected.isPermanent
            ? i18n.t('inventory.effects.permanent', 'Permanent')
            : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} left`}
    </div>
    {#if !selected.isPermanent && selected.secondsLeft < 0}
        <p
            style={regionStyle(layout, layout.saveToActivate)}
            class="text-center text-[11px] text-[#666]"
        >
            {i18n.t(
                'avatareditor.save.to.activate',
                'Save to activate your selected effect.',
            )}
        </p>
    {/if}
{/if}
