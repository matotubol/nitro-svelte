<script lang="ts">
    import type { Snippet } from 'svelte';

    import Border from '#base/ui/surfaces/Border.svelte';
    import Layout from '#base/ui/layout/Layout.svelte';

    import { catalogDefaultLayout } from './catalogDefaultLayout';

    type Props = {
        preview: Snippet;
        offers: Snippet;
        purchase: Snippet;
        busy?: boolean;
    };

    const { preview, offers, purchase, busy = false }: Props = $props();
</script>

{#snippet previewRegion()}
    <div class="relative h-full min-h-0 overflow-hidden">
        {@render preview()}
    </div>
{/snippet}

{#snippet offersRegion()}
    <Border
        variant={6}
        blend={0.5}
        class={`relative h-full min-h-0 overflow-hidden ${busy ? 'opacity-50' : ''}`}
    >
        <div class="h-full min-h-0" aria-busy={busy}>{@render offers()}</div>
    </Border>
{/snippet}

<Layout
    definition={catalogDefaultLayout}
    regions={{ preview: previewRegion, offers: offersRegion, purchase }}
/>
