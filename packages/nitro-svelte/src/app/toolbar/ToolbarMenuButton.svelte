<script lang="ts">
    type Props = {
        icon: string;
        label: string;
        onclick?: () => void;
    };

    const { icon, label, onclick }: Props = $props();
</script>

<!--
    Always a real button — a menu entry IS a command, so `disabled` is the honest
    state for one whose feature has not landed yet: announced by screen readers,
    skipped by Tab, and visibly inactive.
-->
<button type="button" class="toolbar-menu-button" disabled={!onclick} {onclick}>
    <span class="toolbar-menu-icon {icon}" aria-hidden="true"></span>
    <span class="toolbar-menu-label">{label}</span>
</button>

<style>
    .toolbar-menu-button {
        width: 3.875rem;
        height: 2.6875rem;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
    }

    .toolbar-menu-button:disabled {
        cursor: default;
        opacity: 0.6;
    }

    .toolbar-menu-button:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: 1px;
    }

    .toolbar-menu-icon {
        display: block;
        margin-inline: auto;
        height: 32px;
        background-repeat: no-repeat;
        background-position: center;
        image-rendering: pixelated;
        filter: grayscale(1);
        transition: filter 200ms ease-out;
    }

    .toolbar-menu-label {
        display: block;
        overflow: hidden;
        color: #ffffff;
        font-size: 0.6rem;
        text-align: center;
        text-shadow: 1px 1px rgb(0 0 0 / 0.3);
        white-space: nowrap;
    }

    .toolbar-menu-button:enabled:hover .toolbar-menu-icon {
        filter: grayscale(0);
    }

    .toolbar-menu-button:enabled:hover .toolbar-menu-label {
        color: #21c1e2;
    }
</style>
