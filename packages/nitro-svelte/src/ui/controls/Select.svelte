<script lang="ts" generics="Value extends string | number">
    import type { Snippet } from 'svelte';
    import { tick } from 'svelte';
    import NineSlice from '#base/ui/surfaces/NineSlice.svelte';
    import FlashScrollList from './FlashScrollList.svelte';
    import ScrollArea from './ScrollArea.svelte';

    type Props = {
        id?: string;
        value: Value;
        options: readonly { value: Value; label: string }[];
        label: string;
        onchange: (value: Value) => void;
        disabled?: boolean;
        variant?: 0 | 3;
        labelContent?: Snippet<[string, Value]>;
        itemHeight?: number;
    };
    const uid = $props.id();
    const {
        id = uid,
        value,
        options,
        label,
        onchange,
        disabled = false,
        variant = 0,
        labelContent,
        itemHeight = 19,
    }: Props = $props();
    let trigger: HTMLButtonElement;
    let popup: HTMLDivElement;
    let open = $state(false);
    let active = $state(-1);
    let hovered = $state(-1);
    let keyboardActive = $state(false);
    let left = $state(0);
    let top = $state(0);
    let minWidth = $state(0);
    const selected = $derived(options.findIndex(option => option.value === value));

    const move = (index: number) => {
        keyboardActive = true;
        active = Math.max(0, Math.min(options.length - 1, index));
        popup
            .querySelector(`[data-index="${active}"]`)
            ?.scrollIntoView({ block: 'nearest' });
    };

    // DropBaseController expands at the control's own position, then fits to the desktop.
    const expand = async () => {
        if (disabled || !options.length) return;
        const bounds = trigger.getBoundingClientRect();
        left = bounds.left;
        top = bounds.top;
        minWidth = bounds.width;
        active = Math.max(0, selected);
        hovered = -1;
        open = true;
        popup.showPopover();
        await tick();
        const menu = popup.getBoundingClientRect();
        left = Math.max(0, Math.min(bounds.left, window.innerWidth - menu.width));
        top = Math.max(30, Math.min(bounds.top, window.innerHeight - menu.height));
        move(active);
    };

    const close = () => {
        popup.hidePopover();
        open = false;
    };

    const choose = (index: number) => {
        const option = options.at(index);
        if (!option) return;
        onchange(option.value);
        close();
        trigger.focus();
    };

    const keydown = async (event: KeyboardEvent) => {
        if (event.key === 'Tab') {
            close();
            return;
        }
        if (event.key === 'Escape') {
            if (open) {
                event.stopPropagation();
                event.preventDefault();
                close();
                trigger.focus();
            }
            return;
        }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(event.key)) {
            event.preventDefault();
            if (!open) {
                await expand();
                return;
            }
            if (event.key === 'Enter' || event.key === ' ') {
                choose(active);
                return;
            }
            move(
                event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? options.length - 1
                      : active + (event.key === 'ArrowDown' ? 1 : -1),
            );
        } else if (
            event.key.length === 1 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
        ) {
            const matches = options
                .map((option, index) => ({ ...option, index }))
                .filter(option =>
                    option.label
                        .toLocaleLowerCase()
                        .startsWith(event.key.toLocaleLowerCase()),
                );
            const match =
                matches.find(option => option.index > active) ?? matches.at(0);
            if (match) {
                event.preventDefault();
                if (!open) await expand();
                move(match.index);
            }
        }
    };
</script>

{#snippet optionRows()}
    {#each options as option, index (option.value)}
        <button
            type="button"
            role="option"
            id="{id}-{index}"
            data-index={index}
            aria-selected={option.value === value}
            tabindex="-1"
            style:height={itemHeight + 'px'}
            class="block w-full cursor-pointer border-0 px-[4px] pt-px pb-[2px] text-left whitespace-nowrap text-black"
            style:background-image={hovered === index
                ? `var(--dropmenuitem-${variant}-hovering-src)`
                : (keyboardActive && active === index) || option.value === value
                  ? `var(--dropmenuitem-${variant}-selected-src)`
                  : variant === 3
                    ? 'none'
                    : 'var(--dropmenuitem-0-default-src)'}
            style:background-size="100% 100%"
            onpointermove={() => {
                keyboardActive = false;
                hovered = index;
                active = index;
            }}
            onpointerleave={() => {
                hovered = -1;
            }}
            onclick={() => choose(index)}
            >{#if labelContent}{@render labelContent(
                    option.label,
                    option.value,
                )}{:else}{option.label}{/if}</button
        >
    {/each}
{/snippet}

<button
    bind:this={trigger}
    {id}
    type="button"
    role="combobox"
    aria-label={label}
    aria-expanded={open}
    aria-controls="{id}-list"
    aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
    aria-haspopup="listbox"
    {disabled}
    class="relative isolate h-full w-full cursor-pointer border-0 bg-transparent py-0 pr-[24px] pl-[10px] text-left text-[12px] text-black focus-visible:outline-2 disabled:opacity-50"
    onclick={async () => {
        if (open) close();
        else await expand();
    }}
    onkeydown={keydown}
>
    {#if variant === 3}
        <NineSlice
            image="url('/assets/images/dropmenu/3-frame-default.png')"
            slice="6 fill"
            width="6px"
        />
        <span
            class="absolute top-1 right-[24px] left-[6px] overflow-hidden whitespace-nowrap"
            >{#if labelContent}{@render labelContent(
                    options[selected]?.label ?? '',
                    value,
                )}{:else}{options[selected]?.label ?? ''}{/if}</span
        >
        <span class="ubuntu-arrow" aria-hidden="true"></span>
    {:else}
        <NineSlice image="var(--dropmenu-0-default-src)" slice="3 fill" width="3px" />
        <span class="block truncate"
            >{#if labelContent}{@render labelContent(
                    options[selected]?.label ?? '',
                    value,
                )}{:else}{options[selected]?.label ?? ''}{/if}</span
        >
        <img
            src="/assets/images/dropmenu/0-default-arrow.png"
            alt=""
            class="pixel-art pointer-events-none absolute top-[2px] right-[5px] size-[16px]"
        />
    {/if}
</button>

<div
    bind:this={popup}
    popover="auto"
    class="fixed isolate m-0 w-max max-w-screen border-0 bg-transparent px-[6px] pt-[2px] pb-[5px] text-[12px] text-black"
    style:left="{left}px"
    style:top="{top}px"
    style:min-width="{minWidth}px"
    ontoggle={event => {
        open = event.newState === 'open';
    }}
>
    <NineSlice
        image={variant === 3
            ? "url('/assets/images/dropmenu/3-frame-default.png')"
            : 'var(--dropmenu-0-default-src)'}
        slice={variant === 3 ? '6 fill' : '3 fill'}
        width={variant === 3 ? '6px' : '3px'}
    />
    {#if variant === 3}
        <div
            role="listbox"
            id="{id}-list"
            aria-label={label}
            tabindex="-1"
            onkeydown={keydown}
        >
            <FlashScrollList
                variant={3}
                aria-label={label}
                style={'height:min(' +
                    options.length * itemHeight +
                    'px,calc(100dvh - 37px))'}
            >
                {@render optionRows()}
            </FlashScrollList>
        </div>
    {:else}
        <ScrollArea
            variant={0}
            class="max-h-[calc(100vh-37px)] overflow-x-hidden"
            role="listbox"
            id="{id}-list"
            aria-label={label}
            onkeydown={keydown}
        >
            {@render optionRows()}
        </ScrollArea>
    {/if}
</div>

<style>
    .ubuntu-arrow {
        position: absolute;
        right: 2px;
        top: 2px;
        width: 22px;
        height: 20px;
        background: url('/assets/images/dropmenu/3-arrow-default.png') no-repeat;
        image-rendering: var(--ui-image-rendering);
    }
    button:is(:hover, :focus-visible) .ubuntu-arrow {
        background-image: url('/assets/images/dropmenu/3-arrow-hovering.png');
    }
</style>
