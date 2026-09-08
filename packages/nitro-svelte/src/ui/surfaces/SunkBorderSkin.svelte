<script lang="ts">
    // illumina_light_skin_border_sunk_xml: asymmetric strips, all colorize=false.
    const pieces = [
        ['top-left', 'left:0;top:0;width:12px;height:14px'],
        ['top-center', 'left:12px;top:0;width:calc(100% - 18px);height:14px'],
        ['top-right', 'right:0;top:0;width:6px;height:14px'],
        ['center-left', 'left:0;top:14px;width:8px;height:calc(100% - 18px)'],
        [
            'center-center',
            'left:8px;top:14px;width:calc(100% - 9px);height:calc(100% - 18px)',
        ],
        ['center-right', 'right:0;top:14px;width:1px;height:calc(100% - 18px)'],
        ['bottom-left', 'left:0;bottom:0;width:8px;height:4px'],
        ['bottom-center', 'left:8px;bottom:0;width:calc(100% - 12px);height:4px'],
        ['bottom-right', 'right:0;bottom:0;width:4px;height:4px'],
    ];
</script>

<span class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
    {#each pieces as [name, style] (name)}
        <img
            src="/assets/images/border/102-default-{name}.png"
            alt=""
            class="absolute max-w-none [image-rendering:pixelated]"
            {style}
        />
    {/each}
</span>
