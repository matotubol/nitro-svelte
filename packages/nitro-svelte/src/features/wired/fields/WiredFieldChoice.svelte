<script lang="ts">
    import { choiceWord } from '../model/wiredSummary';

    /* Radio pills up to four choices, a select above that (C4); values stay the server's enum names. */
    type Props = {
        value: unknown;
        choices: readonly string[];
        onchange: (value: string) => void;
    };

    const { value, choices, onchange }: Props = $props();

    const current = $derived(typeof value === 'string' ? value : '');
</script>

{#if choices.length <= 4}
    <div class="pills" role="radiogroup">
        {#each choices as choice (choice)}
            <button
                type="button"
                role="radio"
                class="pill"
                class:selected={choice === current}
                aria-checked={choice === current}
                onclick={() => onchange(choice)}
            >
                {choiceWord(choice)}
            </button>
        {/each}
    </div>
{:else}
    <select
        class="nitro-field"
        value={current}
        onchange={event => onchange(event.currentTarget.value)}
    >
        {#each choices as choice (choice)}
            <option value={choice}>{choiceWord(choice)}</option>
        {/each}
    </select>
{/if}

<style>
    .pills {
        display: flex;
        gap: 2px;
    }

    .pill {
        flex: 1 1 0;
        padding: 4px 6px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.25);
        color: rgb(255 255 255 / 0.65);
        font-size: 11px;
        cursor: pointer;
    }

    .pill.selected {
        background: rgb(255 255 255 / 0.15);
        color: #ffffff;
        font-weight: 700;
    }
</style>
