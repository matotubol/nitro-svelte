<script lang="ts">
    import ForumLabel from './ForumLabel.svelte';
    import { forumLayouts } from './forumLayouts.generated';
    import { forumBody } from './forumBody';
    const { text }: { text: string } = $props();
    const region =
        forumLayouts.messageRow.regions[
            'msg_container/message_text_container/message_text'
        ];
    const lines = $derived(forumBody(text));
</script>

{#each lines as line, index (index)}
    <div class:quoted={line.quoted}>
        {#if line.runs.length === 1 && !line.runs[0].underline}
            {@const run = line.runs[0]}
            <ForumLabel {region} text={run.text} bold={run.bold} italic={run.italic} />
        {:else}
            {#each line.runs as run, position (position)}<span
                    style:font-weight={run.bold ? 'bold' : undefined}
                    style:font-style={run.italic ? 'italic' : undefined}
                    style:text-decoration={run.underline ? 'underline' : undefined}
                    >{run.text}</span
                >{/each}{/if}
    </div>
{/each}

<style>
    div {
        font-family: Ubuntu, sans-serif;
        font-size: 12px;
        line-height: 14px;
        min-height: 1em;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
    }
    .quoted {
        margin: 0 20px;
        padding: 1px 3px;
        background: #ccc;
    }
</style>
