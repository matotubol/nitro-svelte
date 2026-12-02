<script lang="ts" generics="Value extends string | number">
    import type { Snippet } from 'svelte';
    import { SELECTION_CONTROL_SKINS } from '#base/theme/skins/selectionControls';
    type Props = {
        name: string;
        value: Value;
        selected: Value;
        label: string;
        children?: Snippet;
        disabled?: boolean;
        onchange: (value: Value) => void;
    };
    const {
        name,
        value,
        selected,
        label,
        children,
        disabled = false,
        onchange,
    }: Props = $props();
    const skin = SELECTION_CONTROL_SKINS.radio;
</script>

<label
    class="flex min-h-5 cursor-pointer items-center gap-1 has-disabled:cursor-default has-disabled:opacity-50"
>
    <input
        type="radio"
        aria-label={label}
        {name}
        {value}
        {disabled}
        checked={selected === value}
        onchange={() => onchange(value)}
        style:width="{skin.size}px"
        style:height="{skin.size}px"
        style:background-image={skin.image}
        style:background-position="{selected === value ? skin.selectedX : 0}px 0"
    />
    {#if children}{@render children()}{:else}<span>{label}</span>{/if}
</label>

<style>
    input {
        appearance: none;
        flex: none;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 0;
        background-color: transparent;
        background-repeat: no-repeat;
        background-size: auto;
        image-rendering: var(--ui-image-rendering);
        cursor: inherit;
        box-shadow: none;
    }
    input:focus-visible {
        outline: 2px solid #418db0;
        outline-offset: 1px;
    }
</style>
