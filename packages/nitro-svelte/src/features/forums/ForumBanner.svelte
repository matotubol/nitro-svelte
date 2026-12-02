<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { ForumDataMessageType } from '@nitrodevco/nitro-packets';
    import { GroupBadge } from '#base/features/groups';
    import { openGroup } from '#base/features/groups/api';
    import { forumLayouts } from './forumLayouts.generated';
    import ForumLabel from './ForumLabel.svelte';

    const {
        title,
        description,
        forum,
        list = 0,
        children,
    }: {
        title: string;
        description: string;
        forum?: ForumDataMessageType | null;
        list?: number;
        children?: Snippet;
    } = $props();
    const r = forumLayouts.main.regions;
</script>

<header
    class="banner"
    style:height={r.top_part.height + 'px'}
    style:background={r.top_part.color}
>
    <span class="icon">
        {#if forum}<GroupBadge code={forum.icon} />{:else}<img
                src={'/assets/flash/forums/forum_forum_list' + list + '.png'}
                alt=""
                width="44"
                height="43"
            />{/if}
    </span>
    <h2><ForumLabel region={r['top_part/top_header_text']} text={title} truncate /></h2>
    <p>
        <ForumLabel region={r['top_part/top_text']} text={description} maxLines={2} />
    </p>
    {#if forum}<button
            type="button"
            class="visit"
            aria-label={forum.name}
            onclick={() => {
                openGroup(forum.groupId);
            }}
        ></button>{/if}
    {#if children}<div class="tools">{@render children()}</div>{/if}
</header>

<style>
    .banner {
        position: relative;
        flex: none;
        color: white;
    }
    .icon {
        position: absolute;
        inset: 0 auto 0 0;
        width: 80px;
        display: grid;
        place-items: center;
        background: black;
    }
    img {
        image-rendering: var(--ui-image-rendering);
    }
    h2,
    p {
        position: absolute;
        left: 90px;
        right: 4px;
        overflow: hidden;
        margin: 0;
    }
    h2 {
        top: 10px;
        height: 30px;
        font:
            bold 24px/30px Ubuntu,
            sans-serif;
    }
    p {
        top: 40px;
        height: 40px;
        font:
            12px/14px Ubuntu,
            sans-serif;
    }
    .visit {
        position: absolute;
        inset: 0;
        cursor: pointer;
        background: transparent;
        border: 0;
    }
    .tools {
        position: absolute;
        right: 1px;
        bottom: 2px;
    }
</style>
