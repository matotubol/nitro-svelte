<script lang="ts">
    import type { Snippet } from 'svelte';

    type Props = { children: Snippet } & (
        { href: string; onclick?: never } | { href?: undefined; onclick: () => void }
    );
    const { children, href, onclick }: Props = $props();
    const pieces = [
        'top-left',
        'top-center',
        'top-right',
        'center-left',
        'center-center',
        'center-right',
        'bottom-left',
        'bottom-center',
        'bottom-right',
    ] as const;
</script>

{#snippet content()}
    <span class="glow" aria-hidden="true"></span>
    <span class="face" aria-hidden="true">
        {#each pieces as piece (piece)}
            <span
                style:--rest="var(--button-100-default-button-{piece}-src)"
                style:--pressed="var(--button-100-pressed-button-{piece}-src)"
            ></span>
        {/each}
    </span>
    <span class="label">{@render children()}</span>
{/snippet}

{#if href}
    <a
        class="illumina-button text-style-il-button"
        {href}
        target="_blank"
        rel="noopener noreferrer"
    >
        {@render content()}
    </a>
{:else}
    <button class="illumina-button text-style-il-button" type="button" {onclick}>
        {@render content()}
    </button>
{/if}

<style>
    .illumina-button {
        position: relative;
        display: inline-flex;
        min-height: 48px;
        max-width: 100%;
        min-width: 48px;
        align-items: center;
        justify-content: center;
        padding: 14px 24px;
        color: #000;
        line-height: 1.15;
        text-align: center;
        text-decoration: none;
        text-shadow: 0 1px rgb(255 255 255 / 70%);
        cursor: pointer;
    }

    .illumina-button:focus-visible {
        outline: 2px solid currentColor;
        outline-offset: -10px;
        border-radius: 15px;
    }

    .glow,
    .face {
        position: absolute;
        pointer-events: none;
        image-rendering: var(--ui-image-rendering);
    }

    .glow {
        inset: 0;
        visibility: hidden;
        border: 0 solid transparent;
        border-image: var(--button-100-hovering-src) 19 fill / 19px;
    }

    .illumina-button:is(:hover, :active) .glow {
        visibility: visible;
    }

    .face {
        inset: 11px;
        display: grid;
        grid-template-columns: 6px 1fr 4px;
        grid-template-rows: 8px 1fr 8px;
    }

    .face > span {
        background: var(--rest) 0 0 / 100% 100% no-repeat;
    }

    .illumina-button:active .face > span {
        background-image: var(--pressed);
    }

    .face::before,
    .face::after {
        position: absolute;
        top: calc(50% - 2px);
        width: 3px;
        height: 5px;
        content: '';
    }

    .face::before {
        left: 1px;
        background-image: var(--button-100-default-button-center-left-curve-src);
    }

    .face::after {
        right: 1px;
        background-image: var(--button-100-default-button-center-right-curve-src);
    }

    .illumina-button:active .face::before,
    .illumina-button:active .face::after {
        display: none;
    }

    .label {
        position: relative;
        overflow-wrap: anywhere;
    }
</style>
