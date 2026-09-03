<script lang="ts">
    type Props = {
        label: string;
        onclick: () => void;
    };

    const { label, onclick }: Props = $props();
</script>

<button type="button" class="slot" {onclick}>+ {label}</button>

<style>
    .slot {
        flex: none;
        padding: 6px;
        border: 1px dashed rgb(255 255 255 / 0.25);
        border-radius: 3px;
        background: transparent;
        color: rgb(255 255 255 / 0.45);
        font-size: 10px;
        cursor: pointer;
    }

    .slot:hover {
        border-color: rgb(255 255 255 / 0.5);
        color: rgb(255 255 255 / 0.85);
    }
</style>
