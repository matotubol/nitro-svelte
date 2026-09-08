<script lang="ts" generics="Id extends string">
    import { skinBindings, skinVariables } from '#base/theme/skins/controls';
    import SkinBackground from '#base/ui/surfaces/SkinBackground.svelte';
    const {
        tabs,
        selected,
        onselect,
        label,
        disabled = false,
    }: {
        tabs: readonly { id: Id; label: string }[];
        selected: Id;
        onselect: (id: Id) => void;
        label: string;
        disabled?: boolean;
    } = $props();
</script>

<div class="flex h-full w-full" role="tablist" aria-label={label}>
    {#each tabs as tab, index (tab.id)}
        <button
            type="button"
            role="tab"
            class="skin-control min-w-0 flex-1 text-[12px] aria-selected:font-bold"
            style={`${skinVariables('groupButton', index === 0 ? 0 : index === tabs.length - 1 ? 2 : 1)};${skinBindings('groupButton')}`}
            {disabled}
            aria-selected={selected === tab.id}
            data-skin-selected={selected === tab.id}
            onclick={() => onselect(tab.id)}><SkinBackground />{tab.label}</button
        >
    {/each}
</div>
