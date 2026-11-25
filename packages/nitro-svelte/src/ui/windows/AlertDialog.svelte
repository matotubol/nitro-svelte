<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import ModalDialog from './ModalDialog.svelte';

    type Props = {
        title: string;
        message: string;
        subtitle?: string;
        appearance?: 'standard' | 'simple';
        onclose: () => void;
    };
    const {
        title,
        message,
        subtitle,
        appearance = 'standard',
        onclose,
    }: Props = $props();
    const simple = $derived(appearance === 'simple');
</script>

<ModalDialog
    {title}
    {onclose}
    width={simple ? 310 : 278}
    height={simple ? undefined : 141}
    variant={3}
    modal={simple}
    hideClose={simple}
    dismissOnOutside={false}
    contentInsets={simple ? { top: 30, horizontal: 1, bottom: 1 } : undefined}
    draggable={!simple}
>
    {#if simple}
        <div class="text-style-u-regular px-[10px] pt-2 pb-[14px]">
            {#if subtitle}<h2
                    class="font-ubuntu-bold mb-0.5 leading-[19px] text-[#c30000]"
                >
                    {subtitle}
                </h2>{/if}
            <p
                class="mb-2 max-h-[45vh] overflow-auto leading-4 break-words"
                role="alert"
            >
                {message}
            </p>
            <img
                class="pixel-art mt-2 mb-[5px] h-0.5 w-full"
                src="/assets/images/layouts/dialog_horizontal_separator.png"
                alt=""
            />
            <div class="flex justify-center pt-[5px]">
                <Button
                    family="buttonThick"
                    variant={3}
                    tint="#efefef"
                    class="h-7 w-[126px]"
                    onclick={onclose}
                >
                    {i18n.t('alert.close.button', 'Close')}
                </Button>
            </div>
        </div>
    {:else}
        <p
            class="text-style-u-regular absolute top-[14px] left-[27px] h-[57px] w-[210px] overflow-auto leading-4 break-words"
            role="alert"
        >
            {message}
        </p>
        <Button
            family="buttonThick"
            variant={3}
            class="absolute top-[81px] right-[25px] h-6 w-[50px]"
            onclick={onclose}
        >
            {i18n.t('generic.ok', 'OK')}
        </Button>
    {/if}
</ModalDialog>
