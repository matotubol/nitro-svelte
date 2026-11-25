<script lang="ts">
    import Border from '#base/ui/surfaces/Border.svelte';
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
        variant?: 4 | 105;
        placeholder: string;
        maxlength?: number;
        clearOnEscape?: boolean;
        showEmptyIcon?: boolean;
        oninput?: (value: string) => void;
        onsubmit?: () => void;
        onclear?: () => void;
    };

    let {
        value = $bindable(),
        placeholder,
        maxlength,
        clearOnEscape = false,
        showEmptyIcon = true,
        variant,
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
        if (clearOnEscape && event.key === 'Escape' && value) {
            event.stopPropagation();
            clear();
            return;
        }
        if (event.key !== 'Enter') return;

        onsubmit?.();
    };
</script>

{#snippet field()}
    <input
        bind:this={input}
        bind:value
        type="text"
        class={[
            'min-w-0 flex-1 border-0 bg-transparent text-[11px] leading-4 outline-0',
            variant !== undefined
                ? 'text-[#666] placeholder:text-[#666]'
                : 'text-white placeholder:text-white/40',
        ]}
        aria-label={placeholder}
        {placeholder}
        {maxlength}
        oninput={event => oninput?.(event.currentTarget.value)}
        onkeydown={keydown}
    />
    {#if showEmptyIcon || value.length}<button
            type="button"
            class="flex size-5 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0"
            aria-label={placeholder}
            aria-hidden={value.length === 0}
            tabindex={value.length ? 0 : -1}
            onclick={clear}
        >
            <img
                src={value.length > 0
                    ? '/assets/flash/navigator/icons/close.png'
                    : '/assets/flash/navigator/icons/small_pen.png'}
                width={value.length > 0 ? 11 : 17}
                height={value.length > 0 ? 12 : 18}
                class="pixel-art shrink-0"
                alt=""
            />
        </button>{/if}
{/snippet}

{#if variant !== undefined}
    <Border {variant} class="flex h-6 min-w-0 items-center gap-0.5 py-0.5 pr-0.5 pl-1">
        {@render field()}
    </Border>
{:else}
    <div
        class="flex min-w-0 items-center gap-0.5 rounded-[3px] border border-black/40 bg-black/30 px-[3px] py-px"
    >
        {@render field()}
    </div>
{/if}
