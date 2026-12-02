<script lang="ts">
    import type { GuildBadgePart } from '@nitrodevco/nitro-api';
    import { groupBadgeAtlas } from '#base/runtime/assets/groupBadgeAtlas';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { groups } from './groups.state.svelte';
    import { badgeOffset, groupBadgeParts, groupBadgeLayers } from './groupBadge';

    const {
        code = '',
        parts,
        symbol = false,
    }: {
        code?: string;
        parts?: readonly GuildBadgePart[];
        symbol?: boolean;
    } = $props();
    $effect(() => {
        if (code || parts?.length) groups.requestEditor();
    });
    const uid = $props.id();
    const url = $derived(
        config.getString('asset.urls.generic')?.replace('%libname%', 'group_badge'),
    );
    const atlas = $derived(url ? groupBadgeAtlas(url) : undefined);
    const layers = $derived(
        groupBadgeLayers(parts ?? groupBadgeParts(code), groups.editor, symbol),
    );
</script>

<span class="inline-grid size-[39px] shrink-0 place-items-center" aria-hidden="true">
    {#if atlas}
        {#await atlas then sprites}
            <svg class="pixel-art size-[39px]" viewBox="0 0 39 39">
                {#each layers as { definition, position, tint }, index (index)}
                    {#if definition}
                        {@const frame = sprites.get(definition.fileName)}
                        {@const mask = sprites.get(definition.maskFileName)}
                        {#if frame}
                            {@const filterId = uid + '-' + index}
                            {@const x = badgeOffset(position % 3, frame.w)}
                            {@const y = badgeOffset(Math.floor(position / 3), frame.h)}
                            <defs
                                ><filter
                                    id={filterId}
                                    color-interpolation-filters="sRGB"
                                >
                                    <feComponentTransfer>
                                        <feFuncR
                                            type="linear"
                                            slope={(tint >> 16) / 255}
                                        />
                                        <feFuncG
                                            type="linear"
                                            slope={((tint >> 8) & 255) / 255}
                                        />
                                        <feFuncB
                                            type="linear"
                                            slope={(tint & 255) / 255}
                                        />
                                    </feComponentTransfer>
                                </filter></defs
                            >
                            <svg
                                {x}
                                {y}
                                width={frame.w}
                                height={frame.h}
                                viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`}
                                ><image
                                    href={frame.image}
                                    filter={'url(#' + filterId + ')'}
                                /></svg
                            >
                            {#if mask}<svg
                                    {x}
                                    {y}
                                    width={mask.w}
                                    height={mask.h}
                                    viewBox={`${mask.x} ${mask.y} ${mask.w} ${mask.h}`}
                                    ><image href={mask.image} /></svg
                                >{/if}
                        {/if}
                    {/if}
                {/each}
            </svg>
        {:catch}
            <img src="/assets/flash/groups/icons/group_icon_big_member.png" alt="" />
        {/await}
    {/if}
</span>
