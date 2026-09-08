<script lang="ts">
    import Border from '#base/ui/surfaces/Border.svelte';

    type Props = {
        variant: 4 | 5;
        image: string;
        label: string;
        title: string;
        onclick: () => void;
    };

    const { variant, image, label, title, onclick }: Props = $props();
</script>

<Border {variant} class="h-[60px] min-w-0 flex-1 overflow-hidden">
    <button
        type="button"
        class="absolute inset-0.5 cursor-pointer overflow-hidden border-0 bg-transparent p-0 hover:brightness-110"
        {title}
        {onclick}
    >
        <span
            class="pointer-events-none absolute top-0 left-0 grid h-[59px] w-[186px] place-items-center overflow-hidden"
        >
            <img class="pixel-art max-w-none" src={image} alt="" />
        </span>
        <span
            class="absolute top-[22px] left-[60px] block h-[17px] w-[125px] text-center text-[11px] font-bold"
            >{label}</span
        >
    </button>
</Border>
