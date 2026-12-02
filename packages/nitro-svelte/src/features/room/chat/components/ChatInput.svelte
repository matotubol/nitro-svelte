<script lang="ts">
    import { untrack } from 'svelte';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { onDismiss } from '#base/lib/onDismiss.svelte';
    import { TimerBag } from '#base/lib/TimerBag';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';

    import { chat } from '../chat.state.svelte';
    import ChatStyleMenu from './ChatStyleMenu.svelte';

    /** `chat_input`'s `max_chars` in the flash layout. */
    const DEFAULT_MAX_LENGTH = 100;

    /* `RoomChatInputView`'s two one-shot timers: the first keystroke of a burst arms the
       debounce, later ones only push the idle timer back. */
    const TYPING_DEBOUNCE_MS = 1000;
    const TYPING_IDLE_MS = 10000;

    let field = $state<HTMLInputElement>();
    let container = $state<HTMLElement>();
    let value = $state('');
    let isMenuOpen = $state(false);
    let showPrompt = $state(true);
    const prompt = $derived(
        i18n.t('widgets.chatinput.default', 'Click here to chat...'),
    );

    const maxLength = $derived(
        config.getNumber('chat.input.maxlength') ?? DEFAULT_MAX_LENGTH,
    );

    // Habbo drives the chat modes off localised prefixes, so a hotel can rename them
    const modeShout = $derived(i18n.t('widgets.chatinput.mode.shout', ':shout'));
    const modeWhisper = $derived(i18n.t('widgets.chatinput.mode.whisper', ':whisper'));
    const modeSpeak = $derived(i18n.t('widgets.chatinput.mode.speak', ':speak'));

    $effect(() => {
        const request = chat.whisperRequest;
        if (!request) return;
        untrack(() => {
            value = `${modeWhisper} ${request.name} `;
            if (field) {
                field.value = value;
                field.focus();
                field.setSelectionRange(value.length, value.length);
            }
        });
    });

    // Plain fields: nothing renders from these, and a $state write per keystroke would
    // invalidate the bar for a value nobody reads.
    const timers = new TimerBag();
    let isTyping = false;
    /** Whether a "typing" actually reached the server, so we know to take it back. */
    let typingSent = false;
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;

    onDismiss(
        () => isMenuOpen,
        () => [container],
        () => (isMenuOpen = false),
    );

    const stopTypingTimers = (): void => {
        if (typingTimer !== undefined) timers.clearTimeout(typingTimer);
        if (idleTimer !== undefined) timers.clearTimeout(idleTimer);

        typingTimer = undefined;
        idleTimer = undefined;
    };

    const onTypingSettled = (): void => {
        typingTimer = undefined;

        if (isTyping) typingSent = true;

        chat.setTyping(isTyping);
    };

    const onTypingIdle = (): void => {
        idleTimer = undefined;

        if (isTyping) typingSent = false;

        isTyping = false;

        chat.setTyping(false);
    };

    /** Returns the prefix to leave behind in the field — a whisper keeps its target. */
    const submit = (text: string, shiftKey: boolean): string => {
        const trimmed = text.trim();

        if (!trimmed.length) return '';

        const parts = trimmed.split(' ');
        // shift+enter shouts, the same accelerator the flash client used
        let mode = shiftKey ? 'shout' : 'talk';
        let recipient = '';
        let carryOver = '';

        switch (parts[0]) {
            case modeWhisper:
                mode = 'whisper';
                recipient = parts[1] ?? '';
                carryOver = `${modeWhisper} ${recipient} `;
                parts.splice(0, 2);
                break;
            case modeShout:
                mode = 'shout';
                parts.shift();
                break;
            case modeSpeak:
                mode = 'talk';
                parts.shift();
                break;
        }

        const message = parts.join(' ');

        // ':whisper name' with nothing after it is a half-typed command, not a line
        if (!message.length) return carryOver;

        if (mode === 'whisper') {
            if (!recipient.length) return '';

            chat.whisper(recipient, message);
        } else if (mode === 'shout') {
            chat.shout(message);
        } else {
            chat.say(message);
        }

        return carryOver;
    };

    const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === 'Enter') {
            event.preventDefault();

            // an empty field is a no-op and keeps focus; flash never blurs on enter
            if (!value.length) return;

            value = submit(value, event.shiftKey);

            stopTypingTimers();

            isTyping = false;

            // we told the server we were typing, so take it back explicitly
            if (typingSent) chat.setTyping(false);

            typingSent = false;

            return;
        }

        // one backspace clears a bare ':whisper <name> ' rather than eating a space
        if (event.key === 'Backspace') {
            const parts = value.split(' ');

            if (parts.length !== 3 || parts[0] !== modeWhisper || parts[2] !== '')
                return;

            event.preventDefault();

            value = '';
        }
    };

    const onInput = (): void => {
        if (idleTimer !== undefined) timers.clearTimeout(idleTimer);

        idleTimer = undefined;

        if (!value.length) {
            isTyping = false;

            // arms the debounce, which will now carry a "stopped typing"
            if (typingTimer === undefined)
                typingTimer = timers.timeout(onTypingSettled, TYPING_DEBOUNCE_MS);

            return;
        }

        // one "typing" per burst: later keystrokes only push the idle timer back
        if (!isTyping) {
            isTyping = true;

            if (typingTimer !== undefined) timers.clearTimeout(typingTimer);

            typingTimer = timers.timeout(onTypingSettled, TYPING_DEBOUNCE_MS);
        }

        idleTimer = timers.timeout(onTypingIdle, TYPING_IDLE_MS);
    };

    // Typing anywhere in the client goes to the chat bar, unless the keystroke belongs to
    // a field that already has focus.
    const onDocumentKeyDown = (event: KeyboardEvent): void => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.key === ' ') return;
        if (event.key.length !== 1) return;

        const active = document.activeElement;

        if (
            active instanceof HTMLInputElement ||
            active instanceof HTMLTextAreaElement ||
            (active instanceof HTMLElement && active.isContentEditable)
        )
            return;

        field?.focus();
    };

    // Leaving the room mid-sentence would otherwise leave us flagged as typing forever.
    $effect(() => () => {
        timers.disposeAll();

        if (typingSent) chat.setTyping(false);
    });
</script>

<svelte:document onkeydown={onDocumentKeyDown} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div bind:this={container} class="nitro-chat-input">
    {#if isMenuOpen}
        <ChatStyleMenu />
    {/if}

    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="chat-input-field" onclick={() => field?.focus()}>
        <input
            bind:this={field}
            bind:value
            type="text"
            maxlength={maxLength}
            aria-label={prompt}
            onfocus={() => (showPrompt = false)}
            oninput={onInput}
            onkeydown={onKeyDown}
        />
        {#if showPrompt && !value}
            <span class="chat-prompt" aria-hidden="true">
                <FlashLabel
                    text={prompt}
                    textStyle="quest_regular"
                    fontFace="ubuntu-italic"
                    size={17}
                    color={0x999999}
                    format={{ italic: true, kerning: false }}
                    topAligned
                    onloadfont={loadFlashFont}
                />
            </span>
        {/if}
    </div>

    <button
        type="button"
        class="chat-input-styles"
        aria-label={i18n.t('widgets.chatinput.style', 'Chat style')}
        aria-expanded={isMenuOpen}
        onclick={() => (isMenuOpen = !isMenuOpen)}
    >
        <span class="chat-input-styles-arrow"></span>
        <span class="chat-input-styles-icon"></span>
    </button>
</div>

<style>
    /*
     * Geometry from the flash client's `chatinput_window_new.xml`: a 471-wide widget with
     * a 38-tall input row, `input_border` at x=11 running to x=411, and the 57x38 styles
     * block drawn over its left edge. The shell docks the widget using toolbar widths;
     * the reserved habbicon space remains part of the source geometry.
     */
    .nitro-chat-input {
        position: relative;
        width: 100%;
        height: 38px;
        pointer-events: auto;
    }

    /* `<border style="8">`: the theme's white-with-thick-dark-border nine-slice */
    .chat-input-field {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 11px;
        right: 60px;
        cursor: text;
        border-style: solid;
        border-width: 10px;
        border-image-source: var(--border-8-default-src);
        border-image-slice: 10 10 10 10 fill;
        border-image-width: 10px;
        border-image-repeat: stretch;
        image-rendering: var(--ui-image-rendering);
    }

    /* `chat_input` in the layout: x=50 y=7, 24 tall, Ubuntu 17 */
    .chat-input-field input,
    .chat-prompt {
        position: absolute;
        z-index: 1;
        left: 40px;
        right: 14px;
        top: -3px;
        height: 24px;
        width: auto;
        padding: 0;
        border: 0;
        outline: none;
        background: transparent;
        color: #000000;
        font-family: Ubuntu;
        font-size: 17px;
        line-height: 24px;
    }

    /* `RoomChatInputView` builds the placeholder as italic 0x999999. */
    .chat-prompt {
        overflow: hidden;
        pointer-events: none;
        color: #999999;
        font-style: italic;
    }

    .chat-input-styles {
        position: absolute;
        top: 0;
        left: 0;
        width: 60px;
        height: 39px;
        padding: 0;
        border: 0;
        cursor: pointer;
        background-color: transparent;
        background-image: url('/assets/flash/chat/chat_style_block.png');
        background-repeat: no-repeat;
        image-rendering: var(--ui-image-rendering);
    }

    /* `<icon style="7" color="0x04c4c4c">` at x=10 y=17 */
    .chat-input-styles-arrow {
        position: absolute;
        left: 10px;
        top: 17px;
        width: 9px;
        height: 5px;
        background-color: #4c4c4c;
        mask-image: url('/assets/flash/icons/arrow-down-black.png');
        mask-size: 9px 5px;
        mask-repeat: no-repeat;
    }

    /* `style_icon` (common_chat_styles) at x=25 y=10, 17x19 */
    .chat-input-styles-icon {
        position: absolute;
        left: 25px;
        top: 10px;
        width: 17px;
        height: 19px;
        background-image: url('/assets/flash/chat/styles-icon.png');
        background-repeat: no-repeat;
        image-rendering: var(--ui-image-rendering);
    }

    .chat-input-styles:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: 2px;
    }
</style>
