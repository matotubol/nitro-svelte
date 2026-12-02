<script lang="ts">
    import type { Snippet } from 'svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import AlertDialog from '#base/ui/windows/AlertDialog.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { playerBlocks } from '../playerBlocks.state.svelte';
    import { profileLayout as layout } from './profileLayout.generated';
    import { profileTextRuns } from './profileText';

    const {
        userId,
        own,
        children,
    }: { userId: number; own: boolean; children: Snippet } = $props();
    const r = layout.regions;
    const card = r['blocked_container/border6'];
    const message = r['blocked_container/border6/blocked_html'];
    const blocked = $derived(!own && playerBlocks.has(userId));
    let prompt = $state<'block' | 'unblock'>();
    const layers = [
        'blocked_bg',
        'blocked_bg_2',
        'blocked_bg_3',
        'blocked_bg_4',
        'blocked_bg_5',
    ] as const;
    const html = $derived(i18n.t(message.caption, '<b>User:</b> blocked.<br><br>'));
    const lines = $derived(
        html
            .split(/<(?:u>|a\s)/i)[0]
            .split(/<br\s*\/?\s*>/i)
            .map(line => profileTextRuns(line, {})),
    );
    const unblockText = $derived(
        html.match(/<a\b[^>]*>([^<]*)<\/a>/i)?.[1] ??
            i18n.t('extendedprofile.unblock_player.title', 'Unblock user'),
    );
    function box(key: keyof typeof r) {
        const region = r[key];
        return regionStyle(layout, {
            ...region,
            x: region.absoluteX,
            y: region.absoluteY,
        });
    }
</script>

<div inert={blocked}>
    {@render children()}
    {#if !own}
        <Button
            family="containerButton"
            variant={r.block_button.style}
            style={box('block_button')}
            title={i18n.t('extendedprofile.block_player.tooltip', 'Block this user')}
            aria-label={i18n.t('extendedprofile.block_player.title', 'Block user')}
            onclick={() => (prompt = 'block')}
        >
            <img
                class="pixel-art"
                style={regionStyle(r.block_button, r['block_button/static_bitmap1'])}
                src={'/assets/flash/profile/icons/' +
                    r['block_button/static_bitmap1'].variables.asset_uri +
                    '.png'}
                alt=""
            />
        </Button>
    {/if}
</div>
{#if blocked}
    {#each layers as layer (layer)}
        {@const key = `blocked_container/${layer}` as const}
        <div
            style={box(key)}
            style:background-color={r[key].color}
            style:opacity={r[key].opacity}
        ></div>
    {/each}
    <div
        style={box('blocked_container/border6')}
        style:height="auto"
        style:min-height={card.height + 'px'}
        style:padding={`${message.y}px ${card.width - message.x - message.width}px ${card.height - message.y - message.height}px ${message.x}px`}
    >
        <div class="pointer-events-none absolute inset-0">
            <Border variant={card.style} tint={card.color} class="size-full" />
        </div>
        <div class="blocked-message">
            {#each lines as runs, row (row)}
                {#if row > 0}<br />{/if}
                {#each runs as run, column (column)}
                    {#if run.bold}<strong>{run.text}</strong>{:else}{run.text}{/if}
                {/each}
            {/each}
            <button
                type="button"
                class="cursor-pointer underline"
                onclick={() => (prompt = 'unblock')}>{unblockText}</button
            >
        </div>
    </div>
    <img
        class="pixel-art pointer-events-none"
        style={box('blocked_container/frank_stop')}
        src={'/assets/flash/profile/icons/' +
            r['blocked_container/frank_stop'].variables.asset_uri +
            '.png'}
        alt=""
    />
{/if}

{#if prompt}
    <AlertDialog
        appearance="confirm"
        title={i18n.t(
            `extendedprofile.${prompt}_player.title`,
            prompt === 'block' ? 'Block user' : 'Unblock user',
        )}
        message={i18n.t(
            `extendedprofile.${prompt}_player.desc`,
            prompt === 'block'
                ? 'Are you sure you want to block this user?'
                : 'Are you sure you want to unblock this user?',
        )}
        onclose={() => (prompt = undefined)}
        onconfirm={() => {
            playerBlocks.change(userId, prompt === 'block');
            prompt = undefined;
        }}
    />
{/if}

<style>
    .blocked-message {
        position: relative;
        padding: 1px 2px;
        font:
            12px/14px Ubuntu,
            sans-serif;
        color: #000;
        overflow-wrap: anywhere;
    }
    .blocked-message button {
        font: inherit;
        color: inherit;
    }
</style>
