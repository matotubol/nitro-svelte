<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { groupRegion } from './groupGeometry';
    import type { groupLayouts } from './groupLayouts.generated';
    type Fields = typeof groupLayouts.group_management_window.regions;
    type Field = Fields['step_cont_1/name_txt' | 'step_cont_1/desc_txt'];
    const {
        field,
        id,
        value,
        onchange,
    }: { field: Field; id: string; value: string; onchange: (text: string) => void } =
        $props();
    const wrapped = $derived('wrap' in field.text && field.text.wrap);
    let editing = $state(false);
</script>

<div
    class="field"
    style={groupRegion(field)}
    style:--font-size={field.text.size + 'px'}
>
    {#if wrapped}
        <textarea
            {id}
            {value}
            maxlength={field.text.maxChars}
            class:painted={!editing}
            onfocus={() => (editing = true)}
            onblur={() => (editing = false)}
            oninput={event => onchange(event.currentTarget.value)}
        ></textarea>
    {:else}
        <input
            type="text"
            {id}
            {value}
            maxlength={field.text.maxChars}
            class:painted={!editing}
            onfocus={() => (editing = true)}
            onblur={() => (editing = false)}
            oninput={event => onchange(event.currentTarget.value)}
        />
    {/if}
    {#if !editing && value}
        <div class="glyphs" aria-hidden="true">
            <FlashLabel
                {...layoutLabelProps(field)}
                text={value}
                onloadfont={loadFlashFont}
            />
        </div>
    {/if}
</div>

<style>
    .field {
        overflow: clip;
    }
    input,
    textarea {
        width: 100%;
        height: 100%;
        padding: 2px;
        font:
            var(--font-size) Ubuntu,
            sans-serif;
        color: #000;
        background: #fff;
        border: 1px solid black;
        border-radius: 0;
        resize: none;
        scrollbar-width: none;
    }
    textarea::-webkit-scrollbar {
        display: none;
    }
    .painted {
        color: transparent;
    }
    .glyphs {
        position: absolute;
        inset: 1px;
        padding: 1px;
        pointer-events: none;
        overflow: clip;
    }
</style>
