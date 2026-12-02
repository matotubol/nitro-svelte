<script lang="ts">
    const { title, gap = 4 }: { title: string; gap?: number } = $props();
</script>

<h2
    class="font-ubuntu-bold flex h-[18px] items-center text-[10px] leading-[14px]"
    style:gap="{gap}px"
>
    <span class="rule w-3 shrink-0"></span>
    <span class="min-w-0 truncate" {title}>{title}</span>
    <span class="rule flex-1"></span>
</h2>

<style>
    .rule {
        height: 4px;
        margin-top: 2px;
        background: url('/assets/landing/illumina_light_border_top_center.png') repeat-x
            center;
        image-rendering: var(--ui-image-rendering);
    }
</style>
