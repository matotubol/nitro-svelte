<script lang="ts">
    import type { Snippet } from 'svelte';

    import { type SkinSelection, themeVariables } from '#base/theme/selection';

    type Props = {
        skins: SkinSelection;
        children: Snippet;
    };

    const { skins, children }: Props = $props();
</script>

<div class="contents" style={themeVariables(skins)}>
    {@render children()}
</div>
