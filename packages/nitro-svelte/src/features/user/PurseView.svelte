<script lang="ts">
    import { catalogNavigation } from '#base/features/catalog/api';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { BORDER_SKINS } from '#base/theme/skins/surface';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import NineSlice from '#base/ui/surfaces/NineSlice.svelte';

    import { purseLayout as layout } from './purseLayout.generated';
    import { user } from './user.state.svelte';
    import {
        ACTIVITY_POINT_TYPE_DIAMONDS,
        ACTIVITY_POINT_TYPE_DUCKETS,
        wallet,
    } from './wallet.state.svelte';

    type Rect = { x: number; y: number; width: number; height: number };
    type Icon = Rect & { asset: string };
    type Balance = (typeof layout.balances)['diamonds' | 'credits' | 'duckets'];
    type Tile = typeof layout.club | typeof layout.earnings;
    type Utility = Rect & { tint: string; tooltip: string; icon?: Icon };
    const id = $props.id();
    const hoverFilter = `${id}-purse-hover`;
    const assetRoot = '/assets/flash/purse/';
    const { balances, utilities } = layout;
    const rect = ({ x, y, width, height }: Rect) =>
        `left:${x}px;top:${y}px;width:${width}px;height:${height}px`;
    const rgb = (value: number) => `#${value.toString(16).padStart(6, '0')}`;
    const argb = (value: number) =>
        `${rgb(value & 0xffffff)}${(value >>> 24).toString(16).padStart(2, '0')}`;
    const text = (key: string) => i18n.t(key, '');
    const creditsLabel = $derived(
        `${text(balances.credits.tooltip)} ${wallet.credits}`.trim(),
    );

    const shopUrl = $derived.by(() => {
        const path = config.getString('web.shop.relativeUrl')?.trim();
        if (!path) return undefined;

        const url = URL.parse(path, document.baseURI);
        return url?.protocol === 'https:' || url?.protocol === 'http:'
            ? url.href
            : undefined;
    });
</script>

{#snippet sprite(icon: Icon)}
    <span class="part sprite" style={rect(icon)} aria-hidden="true">
        <img src={assetRoot + icon.asset} alt="" />
    </span>
{/snippet}

{#snippet balanceContent(slot: Balance, amount: number)}
    <span
        class="part count"
        style={rect({ ...slot.label, x: 0, width: slot.label.x + slot.label.width })}
        style:color={rgb(slot.label.color)}
        style:--etching={argb(slot.label.etchingColor)}
    >
        <FlashLabel
            text={String(amount)}
            textStyle={slot.label.textStyle}
            color={slot.label.color}
            onloadfont={loadFlashFont}
        />
    </span>
    {@render sprite(slot.icon)}
{/snippet}

{#snippet activityBalance(slot: Balance, amount: number, page: string)}
    {@const label = `${text(slot.tooltip)} ${amount}`.trim()}
    <button
        type="button"
        class="part region"
        style={rect(slot)}
        title={label}
        aria-label={label}
        onclick={() => catalogNavigation.open(page)}
    >
        {@render balanceContent(slot, amount)}
    </button>
{/snippet}

{#snippet tile(slot: Tile, caption: string, onclick?: () => void)}
    <div class="part backing" style={rect(slot.backing)}>
        <NineSlice
            {...BORDER_SKINS[2]}
            image="url('{assetRoot}border-2.png')"
            tint={slot.backing.tint}
            opacity={slot.backing.opacity}
        />
    </div>
    <button
        type="button"
        class="part region tile"
        style={rect(slot)}
        aria-label={text(slot.tooltip) || undefined}
        title={text(slot.tooltip)}
        disabled={!onclick}
        {onclick}
    >
        {@render sprite(slot.icon)}
        <span
            class="part tile-label"
            style={rect(slot.label)}
            style:color={rgb(slot.label.color)}
        >
            <FlashLabel
                text={caption}
                textStyle={slot.label.textStyle}
                color={slot.label.color}
                wrap={'maxLines' in slot.label
                    ? slot.label.height / slot.label.maxLines
                    : undefined}
                maxLines={'maxLines' in slot.label ? slot.label.maxLines : undefined}
                onloadfont={loadFlashFont}
            />
        </span>
    </button>
{/snippet}

{#snippet utility(slot: Utility, onclick?: () => void)}
    <div class="part" style={rect(slot)}>
        <Button
            family="containerButton"
            variant={0}
            tint={slot.tint}
            title={text(slot.tooltip)}
            aria-label={text(slot.tooltip) || undefined}
            style="display:block;width:100%;height:100%;min-width:0;min-height:0;padding:0"
            disabled={!onclick}
            {onclick}
        >
            {#if slot.icon}
                {@render sprite(slot.icon)}
            {:else}
                {@const label = utilities.help.label}
                <span
                    class="part help-label"
                    style:top="{label.y}px"
                    style:height="{label.height}px"
                    style:color={rgb(label.color)}
                >
                    <FlashLabel
                        text={text(label.key)}
                        textStyle="regular"
                        color={label.color}
                        onloadfont={loadFlashFont}
                        center
                    />
                </span>
            {/if}
        </Button>
    </div>
{/snippet}

<div
    class="purse"
    style:top="{layout.dock.top}px"
    style:right="{layout.dock.right}px"
    style:width="{layout.width}px"
    style:height="{layout.height}px"
    style:--purse-hover="url(#{hoverFilter})"
>
    <!-- Nitro React's brightness_and_shadow_under adds 77 to each color channel on hover. -->
    <svg class="pointer-events-none absolute size-0" aria-hidden="true">
        <defs>
            <filter id={hoverFilter} color-interpolation-filters="sRGB">
                <feComponentTransfer>
                    <feFuncR type="linear" intercept={77 / 255} />
                    <feFuncG type="linear" intercept={77 / 255} />
                    <feFuncB type="linear" intercept={77 / 255} />
                </feComponentTransfer>
            </filter>
        </defs>
    </svg>
    <div class="part backing" style={rect(layout.background)}>
        <NineSlice
            {...BORDER_SKINS[9]}
            image="url('{assetRoot}border-9.png')"
            tint={layout.background.tint}
            opacity={layout.background.opacity}
        />
    </div>
    <div class="part" style={rect(balances)}>
        {@render activityBalance(
            balances.diamonds,
            wallet.activityPointsOf(ACTIVITY_POINT_TYPE_DIAMONDS),
            'loyalty_info',
        )}
        {#if shopUrl}
            <a
                class="part region"
                style={rect(balances.credits)}
                href={shopUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={creditsLabel}
                aria-label={creditsLabel}
            >
                {@render balanceContent(balances.credits, wallet.credits)}
            </a>
        {:else}
            <div class="part" style={rect(balances.credits)} title={creditsLabel}>
                <span class="sr-only">{text(balances.credits.tooltip)} </span>
                {@render balanceContent(balances.credits, wallet.credits)}
            </div>
        {/if}
        {@render activityBalance(
            balances.duckets,
            wallet.activityPointsOf(ACTIVITY_POINT_TYPE_DUCKETS),
            'ducket_info',
        )}
    </div>

    {@render tile(
        layout.club,
        user.clubDaysRemaining > 0
            ? i18n.t('purse.hc.days', '%days%d', {
                  days: String(user.clubDaysRemaining),
              })
            : i18n.t('purse.clubdays.zero.amount.text', 'Join'),
        () => windows.show('hcCenter'),
    )}
    {@render tile(layout.earnings, text(layout.earnings.tooltip))}
    <div
        class="part"
        style={rect(layout.divider)}
        style:background={layout.divider.tint}
    ></div>

    <div class="part" style={rect(utilities)}>
        {@render utility(utilities.help)}
        {@render utility(utilities.logout, () => window.location.reload())}
        {@render utility(utilities.settings)}
    </div>
</div>

<style>
    .purse {
        position: absolute;
        z-index: 30;
        pointer-events: auto;
        font:
            bold 12px/1.4 Ubuntu,
            sans-serif;
    }

    .part {
        position: absolute;
    }

    .backing {
        isolation: isolate;
        pointer-events: none;
    }

    .sprite,
    .count {
        display: grid;
        align-items: center;
        pointer-events: none;
    }

    .sprite {
        justify-items: center;
        image-rendering: pixelated;
    }

    .sprite img {
        max-width: none;
    }

    .count {
        justify-items: end;
        white-space: nowrap;
        filter: drop-shadow(0 1px 0 var(--etching));
    }

    .tile {
        text-align: left;
    }

    .tile-label {
        overflow: hidden;
    }

    .region:not(:disabled) {
        cursor: pointer;
    }

    .region > .sprite {
        filter: drop-shadow(0 1px 0 #00000048);
    }

    .region:not(:disabled):hover > :is(.count, .sprite) {
        filter: var(--purse-hover) drop-shadow(0 1px 0 #00000048);
    }

    .region:not(:disabled):active > :is(.count, .sprite) {
        transform: translateY(1px);
        filter: brightness(0.7) drop-shadow(0 -1px 0 #00000080);
    }

    .region:focus-visible {
        outline: 1px solid currentColor;
    }

    .help-label {
        inset-inline: 0;
        display: grid;
        align-items: end;
        font:
            9px/1.4 Volter,
            sans-serif;
        text-align: center;
    }
</style>
