<script lang="ts">
    /*
     * A filter box with the flash client's trailing affordance: a pen while empty, a
     * cross once there is something to clear. Shared by the navigator's room filter and
     * the catalog's page search.
     *
     * `value` is bindable so the owner keeps the text — the box is a control, not a
     * store, and both callers resync it when the server echoes a different filter back.
     *
     * Two shapes of filter use this: one that costs a round trip (`onsubmit`, on Enter)
     * and one that is a local predicate over data already in hand (`oninput`, per
     * keystroke). A caller picks the one its filter actually is.
     */
    type Props = {
        value: string;
        placeholder: string;
        oninput?: (value: string) => void;
        onsubmit?: () => void;
        onclear?: () => void;
    };

    let {
        value = $bindable(),
        placeholder,
        oninput,
        onsubmit,
        onclear,
    }: Props = $props();

    let input = $state<HTMLInputElement>();

    const clear = () => {
        const hadText = value.length > 0;

        value = '';
        input?.focus();

        if (!hadText) return;

        oninput?.('');
        onclear?.();
    };

    const keydown = (event: KeyboardEvent) => {
        if (event.key !== 'Enter') return;

        onsubmit?.();
    };
</script>

<div class="search-input">
    <input
        bind:this={input}
        bind:value
        type="text"
        aria-label={placeholder}
        {placeholder}
        oninput={event => oninput?.(event.currentTarget.value)}
        onkeydown={keydown}
    />
    <button
        type="button"
        class="affordance"
        aria-label={placeholder}
        aria-hidden={value.length === 0}
        tabindex={value.length ? 0 : -1}
        onclick={clear}
    >
        <span
            class="habbo-icon"
            class:icon-nav-close={value.length > 0}
            class:icon-nav-small-pen={value.length === 0}
        ></span>
    </button>
</div>

<style>
    .search-input {
        display: flex;
        align-items: center;
        gap: 2px;
        min-width: 0;
        padding: 1px 3px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.3);
    }

    input {
        flex: 1 1 auto;
        min-width: 0;
        border: 0;
        background: transparent;
        color: #ffffff;
        font-size: 11px;
        line-height: 16px;
        outline: 0;
    }

    input::placeholder {
        color: rgb(255 255 255 / 0.4);
    }

    .affordance {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
        opacity: 0.6;
    }

    .affordance:hover {
        opacity: 1;
    }
</style>
