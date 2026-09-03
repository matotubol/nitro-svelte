<script lang="ts">
    import type { Snippet } from 'svelte';

    /*
     * The label over a control. One shell for every field kind, so the form's rhythm is
     * one rule: label, control, and a hairline before the kind's common fields.
     */
    type Props = {
        label: string;
        /** the first of the kind's common fields: a hairline sets it off from the type's own */
        divider?: boolean;
        children: Snippet;
    };

    const { label, divider = false, children }: Props = $props();
</script>

<div class="field" class:divider>
    <span class="nitro-label">{label}</span>
    {@render children()}
</div>

<style>
    .field.divider {
        margin-top: 4px;
        padding-top: 8px;
        border-top: 1px solid rgb(0 0 0 / 0.35);
    }
</style>
