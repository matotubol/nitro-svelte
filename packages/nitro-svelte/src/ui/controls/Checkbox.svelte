<script lang="ts">
    import { SELECTION_CONTROL_SKINS } from '#base/theme/skins/selectionControls';
    type Props = {
        checked?: boolean;
        label: string;
        disabled?: boolean;
        onchange?: (checked: boolean) => void;
    };
    let {
        checked = $bindable(false),
        label,
        disabled = false,
        onchange,
    }: Props = $props();
    const skin = SELECTION_CONTROL_SKINS.checkbox;
</script>

<label
    class="flex min-h-5 cursor-pointer items-center gap-1 has-disabled:cursor-default has-disabled:opacity-50"
>
    <input
        type="checkbox"
        {disabled}
        {checked}
        onchange={event => {
            checked = event.currentTarget.checked;
            onchange?.(checked);
        }}
        style:width="{skin.size}px"
        style:height="{skin.size}px"
        style:background-image={skin.image}
        style:background-position="{checked ? skin.selectedX : 0}px 0"
    />
    <span>{label}</span>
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
