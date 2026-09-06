<script lang="ts">
    import { AvatarGenderType } from '@nitrodevco/nitro-api';
    import AvatarImage from './AvatarImage.svelte';

    const {
        type,
        setId,
        colors,
        placeholder,
    }: {
        type: string;
        setId: number;
        colors: readonly number[];
        placeholder?: string;
    } = $props();
    let element: HTMLDivElement;
    let visible = $state(false);
    $effect(() => {
        const observer = new IntersectionObserver(entries => {
            visible = entries.some(
                entry =>
                    entry.isIntersecting &&
                    entry.intersectionRect.width > 0 &&
                    entry.intersectionRect.height > 0,
            );
        });
        observer.observe(element);
        return () => observer.disconnect();
    });
</script>

<div bind:this={element} class="grid h-full w-full place-items-center overflow-hidden">
    {#if visible}
        <AvatarImage
            figure={[type, setId, ...colors].join('-')}
            gender={AvatarGenderType.Male}
            crop="part"
            offsetY={0}
            frame={{ width: 50, height: 50 }}
            {placeholder}
        />
    {/if}
</div>
