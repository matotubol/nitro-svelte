<script lang="ts">
    import ToolbarView from '../../src/app/toolbar/ToolbarView.svelte';
    import { ChatInput } from '../../src/features/room';
    let width = $state(1600);
</script>

<div class="p-2 text-white">
    <button onclick={() => (width = 1600)}>Wide</button>
    <button onclick={() => (width = 900)}>Narrow</button>
</div>
<div class="absolute top-[40px] left-0 h-[500px] bg-[#568192]" style:width="{width}px">
    <ToolbarView>{#snippet chat()}<ChatInput />{/snippet}</ToolbarView>
</div>
