<script lang="ts">
    type Props = {
        value: unknown;
        max: number | undefined;
        onchange: (value: string) => void;
    };

    const { value, max, onchange }: Props = $props();

    const current = $derived(typeof value === 'string' ? value : '');
</script>

{#if max !== undefined && max > 80}
    <textarea
        class="nitro-field"
        rows="3"
        maxlength={max}
        value={current}
        oninput={event => onchange(event.currentTarget.value)}
    ></textarea>
{:else}
    <input
        type="text"
        class="nitro-field"
        maxlength={max}
        value={current}
        oninput={event => onchange(event.currentTarget.value)}
    />
{/if}
