<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { playerLayout } from '../playerLayout.generated';

    const {
        text,
        own,
        onsave,
    }: { text: string; own: boolean; onsave: (value: string) => boolean } = $props();
    const base = 'info_border/infostand_element_list/motto_container';
    const border = playerLayout.regions[base];
    const field = playerLayout.regions[`${base}/motto_text`];
    const pen = playerLayout.regions[`${base}/changemotto.image`];
    const font = layoutLabelProps(field);
    const editable = $derived(
        own && config.getBoolean('infostand.motto.change.enabled'),
    );
    const prompt = $derived(i18n.t('infostand.motto.change', 'Update your motto...'));
    let draft = $derived(text);
    let editingFrom = $state<string | undefined>();
    let composing = $state(false);
    let scroll = $state(0);
    let textHeight = $state(0);
    let lineHeight = $state(font.size);
    $effect(() => {
        let live = true;
        void loadFlashFont(font.fontFace)
            .then(render => {
                if (live && render) lineHeight = render.lineHeight(font.size);
            })
            .catch(() => {
                /* FlashLabel retains its readable text fallback. */
            });
        return () => {
            live = false;
        };
    });
    const editing = $derived(editable && editingFrom === text);
    const showPrompt = $derived(own && !draft && !editing);
    const displayed = $derived(showPrompt ? prompt : draft);
    const color = $derived(editing || showPrompt ? 0xaaaaaa : 0xffffff);
    // InfoStandUserView clamps TextField.textHeight + 5, then adds three pixels for its border.
    const height = $derived(Math.max(23, Math.min(50, textHeight + 5)));
    const limit = $derived(config.getNumber('motto.max.length') ?? field.text.maxChars);
</script>

<div
    class="motto"
    data-infostand-row="motto"
    style:width={border.width + 'px'}
    style:height={height + 3 + 'px'}
>
    <Border variant={border.style} tint={border.color} class="size-full">
        {#if own}<img
                src="/assets/flash/infostand/pencil-icon.png"
                class="pixel-art pointer-events-none absolute"
                alt=""
                width={pen.width}
                height={pen.height}
                style:left={pen.x + 'px'}
                style:top={Math.floor((height + 3) / 2) -
                    Math.floor(pen.height / 2) +
                    'px'}
            />{/if}
        <div
            class="field"
            class:editable
            style:left={field.x + 'px'}
            style:top={field.y + 'px'}
            style:width={field.width + 'px'}
            style:height={height + 'px'}
            style:--motto-top={field.variables.margin_top + 'px'}
            style:--motto-line={lineHeight + 'px'}
            style:--motto-size={font.size + 'px'}
        >
            <div
                class="ink"
                aria-hidden={editable}
                class:composing
                bind:clientHeight={textHeight}
                style:top={Number(field.variables.margin_top) - scroll + 'px'}
            >
                <FlashLabel
                    {...font}
                    text={displayed}
                    {color}
                    wrap={lineHeight}
                    topAligned
                    onloadfont={loadFlashFont}
                />
            </div>
            {#if editable}
                <textarea
                    aria-label={prompt}
                    placeholder={showPrompt ? prompt : ''}
                    maxlength={limit}
                    rows={1}
                    bind:value={draft}
                    spellcheck={false}
                    autocomplete="off"
                    autocapitalize="off"
                    class:composing
                    onfocus={() => (editingFrom = text)}
                    oninput={() => (editingFrom = text)}
                    onscroll={e => (scroll = e.currentTarget.scrollTop)}
                    oncompositionstart={() => (composing = true)}
                    oncompositionend={() => (composing = false)}
                    onkeydown={e => {
                        if (e.key !== 'Enter' || e.isComposing || composing) return;
                        e.preventDefault();
                        if (draft !== prompt && onsave(draft)) {
                            editingFrom = undefined;
                            e.currentTarget.blur();
                        }
                    }}
                ></textarea>
            {/if}
        </div>
    </Border>
</div>

<style>
    .field {
        position: absolute;
        overflow: hidden;
    }
    .ink {
        position: absolute;
        inset-inline: 0;
        pointer-events: none;
    }
    textarea {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
        resize: none;
        overflow: hidden;
        margin: 0;
        border: 0;
        border-radius: 0;
        outline: none;
        box-shadow: none;
        background: transparent;
        padding: calc(var(--motto-top) + 2px) 2px 0;
        font:
            var(--motto-size)/var(--motto-line) Goldfish,
            monospace;
        color: transparent;
        caret-color: #aaa;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
    }
    textarea:focus {
        outline: none;
        box-shadow: none;
    }
    textarea::placeholder {
        color: transparent;
    }
    textarea::selection {
        background: rgb(70 120 190 / 45%);
    }
    textarea.composing {
        color: #aaa;
    }
    .ink.composing {
        visibility: hidden;
    }
    @media (forced-colors: active) {
        .editable .ink {
            visibility: hidden;
        }
        textarea,
        textarea.composing {
            color: CanvasText;
            caret-color: CanvasText;
        }
        textarea::placeholder {
            color: GrayText;
        }
    }
</style>
