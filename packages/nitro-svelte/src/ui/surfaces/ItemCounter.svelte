<script lang="ts">
    import type { Snippet } from 'svelte';
    const { count, label }: { count: number; label?: Snippet<[number]> } = $props();
</script>

{#if count > 1}
    <span
        class="pointer-events-none absolute top-[3px] right-[2px] border border-[#2f6982] bg-white px-px text-[10px] leading-[12px] text-[#2f6982]"
    >
        {#if label}{@render label(count)}{:else}{count}{/if}
    </span>
{/if}
