<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';

    import { chat } from '../chat.state.svelte';
    import { CHAT_FONT_SCALES, selectableChatStyles } from '../chatStyles';

    const styles = $derived(selectableChatStyles(user.clubLevel > 0));
</script>

<!--
    `styleselector_menu_new.xml`: a grid of `chatstyle_template` swatches over a darker
    strip carrying the text-size chips. The swatch is the live bubble art — one CSS
    declaration drives both the picker cell and the bubble it produces.
-->
<div class="chat-styles-menu">
    <div class="chat-styles-grid">
        {#each styles as style (style.id)}
            <button
                type="button"
                class="chat-style-item bubble-{style.id}"
                class:selected={style.id === chat.styleId}
                aria-pressed={style.id === chat.styleId}
                aria-label="Bubble style {style.id}"
                onclick={() => chat.setStyleId(style.id)}
            >
                <span class="chat-style-preview"></span>
            </button>
        {/each}
    </div>

    <div class="chat-styles-footer">
        <span class="chat-styles-footer-title"
            >{i18n.t('widgets.chatinput.text_size', 'Text size')}</span
        >
        <div class="chat-font-sizes">
            {#each CHAT_FONT_SCALES as size (size.label)}
                <button
                    type="button"
                    class="chat-font-size"
                    class:active={size.scale === chat.fontScale}
                    aria-pressed={size.scale === chat.fontScale}
                    onclick={() => chat.setFontScale(size.scale)}
                >
                    {size.label}
                </button>
            {/each}
        </div>
    </div>
</div>

<style>
    /* placed hard against the widget's left edge, clearing the 38px input row by 4px */
    .chat-styles-menu {
        position: absolute;
        left: 2px;
        bottom: calc(100% + 4px);
        z-index: 30;
        padding: 5px 6px 0;
        border: 1px solid rgb(0 0 0 / 0.5);
        border-radius: 6px;
        background: rgb(36 35 30 / 0.94);
        pointer-events: auto;
    }

    .chat-styles-grid {
        display: grid;
        /* `scale_to_fit_items`: every column is the widest item, so the decorated styles
           do not knock the plain ones out of alignment */
        grid-template-columns: repeat(4, 1fr);
        justify-items: center;
        align-items: center;
        gap: 1px;
    }

    .chat-style-item {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-width: 55px;
        min-height: 34px;
        /* `chatstyle_template` insets the 24-tall preview by 5 in a 34-tall region */
        padding: 5px 0;
        border: 0;
        border-radius: 3px;
        background: transparent;
        cursor: pointer;
    }

    .chat-style-item.selected {
        background: rgb(255 255 255 / 0.25);
    }

    .chat-style-item:hover .chat-style-preview {
        filter: brightness(1.1);
    }

    /* `bubble_preview` is `fit_size_to_contents`: the art is drawn 1:1 and the cell grows
       around it, because the decorated HC bubbles exceed the template's 55x24. */
    .chat-style-preview {
        position: relative;
        width: var(--chat-bubble-w, 55px);
        height: var(--chat-bubble-h, 24px);
        background-image: var(--chat-bubble-src);
        background-position: center;
        background-repeat: no-repeat;
        image-rendering: var(--ui-image-rendering);
    }

    .chat-styles-footer {
        position: relative;
        display: flex;
        align-items: center;
        gap: 6px;
        height: 26px;
        margin-top: 4px;
        padding: 0 3px;
        background: rgb(0 0 0 / 0.3);
    }

    .chat-styles-footer-title {
        white-space: nowrap;
        font-family: UbuntuBold;
        font-size: 11px;
        color: #999999;
    }

    .chat-font-sizes {
        display: flex;
        align-items: center;
        gap: 2px;
    }

    .chat-font-size {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 18px;
        height: 18px;
        padding: 0 3px;
        border: 0;
        border-radius: 2px;
        background: transparent;
        cursor: pointer;
        font-family: UbuntuBold;
        font-size: 10px;
        color: #ffffff;
    }

    /* `chatfontsize_template` label colour, over its white `background_color` border */
    .chat-font-size.active {
        background: #ffffff;
        color: #333333;
    }

    .chat-style-item:focus-visible,
    .chat-font-size:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: 1px;
    }
</style>
