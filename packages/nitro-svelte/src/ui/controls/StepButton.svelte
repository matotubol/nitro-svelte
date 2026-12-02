<script lang="ts">
    import type { HTMLButtonAttributes } from 'svelte/elements';
    const {
        increase,
        class: className = '',
        ...attributes
    }: HTMLButtonAttributes & { increase: boolean } = $props();
</script>

<button
    {...attributes}
    type="button"
    class="step-button {className}"
    style:background-position-y={increase ? '-82px' : '-108px'}
></button>

<style>
    /* habbo_skin_button_plus_3_xml / minus_3: native 22px atlas states. */
    .step-button {
        width: 22px;
        height: 22px;
        padding: 0;
        border: 0;
        background-image: url('/assets/images/habbo-skin-ubuntu.png');
        background-position-x: -356px;
        image-rendering: var(--ui-image-rendering);
    }
    .step-button:hover {
        background-position-x: -382px;
    }
    .step-button:active {
        background-position-x: -408px;
    }
    .step-button:disabled {
        background-position-x: -434px;
    }
</style>
