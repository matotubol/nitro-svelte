<script lang="ts">
    import { user } from '#base/features/user/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';

    import LandingSectionTitle from './components/LandingSectionTitle.svelte';
    import LandingWidget from './components/LandingWidget.svelte';
    import {
        etchingOffset,
        landingColumns,
        landingLayers,
        landingLayout,
        landingTextColor,
        rowSpacing,
    } from './landingLayout';
    import { landingImage } from './landingLinks';

    const {
        backdropInset,
        viewport,
        grid,
        gap,
        footerHeight,
        logo,
        avatar,
        bottomSlot,
    } = landingLayout;
    const library = $derived(config.getString('image.library.url') ?? '');

    const backgrounds = $derived(
        landingLayers.flatMap(name => {
            const prefix = `landing.view.${name}`;
            const visible = config.values[`${prefix}.visible`];
            if (visible === false || visible === 'false') return [];
            const source =
                config.getString(`${prefix}.uri`) ??
                (name === 'background_hotel_top'
                    ? '${image.library.url}reception/reception_backdrop_hotel_top_stretch.png'
                    : '');
            const url = landingImage(source, library);
            return url ? [{ name, url }] : [];
        }),
    );
    const logoUrl = $derived(
        landingImage(
            config.getString('landing.view.logo.uri') ??
                '${image.library.url}reception/reception_logo_drape.png',
            library,
        ),
    );

    const defaults = ['welcome', 'promoarticle', 'catalogpromosmall', '', '', ''];
    const slots = $derived(
        defaults.map((fallback, index) => {
            const value =
                config.values[`landing.view.dynamic.slot.${index + 1}.widget`];
            return typeof value === 'string' ? value : fallback;
        }),
    );
    const paneWidth = (side: 'left' | 'right', fallback: number) =>
        Math.max(
            180,
            Math.min(
                1000,
                config.getNumber(`landing.view.dynamic.${side}PaneWidth`) ?? fallback,
            ),
        );
    const flag = (key: string) => {
        const value = config.values[key];
        return value === true || value === 'true' || value === '1';
    };
    const independentRows = $derived(flag('landing.view.dynamic.slot.5.ignore'));
    const sectionTitle = (slot: 4 | 5) =>
        flag(`landing.view.dynamic.slot.${slot}.separator`)
            ? config.getString(`landing.view.dynamic.slot.${slot}.title`)
            : undefined;

    let viewportHeight = $state<number>(viewport.height);
    let hotelTopWidth = $state(123);
    const heights = $state([0, 0, 0, 0, 0]);
    const rowHeight = $derived(
        independentRows
            ? Math.max(
                  Math.max(1, heights[1]) + Math.max(1, heights[3]),
                  Math.max(1, heights[2]) + Math.max(1, heights[4]),
              )
            : Math.max(1, heights[1], heights[2]) + Math.max(1, heights[3], heights[4]),
    );
    const rowsGap = $derived(rowSpacing(viewportHeight, heights[0], rowHeight));
</script>

<section
    class="landing pointer-events-auto absolute inset-0 overflow-hidden"
    aria-label={i18n.t('landing.view.title', 'Hotel view')}
    bind:clientHeight={viewportHeight}
    style:--backdrop-inset="{backdropInset}px"
    style:--viewport-height="{viewport.height}px"
    style:--stage-footer="{footerHeight}px"
    style:--landing-ink={landingTextColor(
        config.getString('landing.view.common.textcolor'),
        '#000000',
    )}
    style:--landing-etch={landingTextColor(
        config.getString('landing.view.common.etchingcolor'),
        '#ffffffb2',
    )}
    style:--landing-shadow="{etchingOffset(
        config.getString('landing.view.common.etchingposition'),
    )} var(--landing-etch)"
>
    <div class="backdrop" aria-hidden="true">
        {#each backgrounds as layer (layer.name)}
            <img
                class={layer.name}
                src={layer.url}
                alt=""
                style:width={layer.name === 'background_hotel_top'
                    ? `${hotelTopWidth}px`
                    : undefined}
                onload={layer.name === 'background_hotel_top'
                    ? event => {
                          if (event.currentTarget instanceof HTMLImageElement)
                              hotelTopWidth = event.currentTarget.naturalWidth;
                      }
                    : undefined}
            />
        {/each}
    </div>
    {#if user.figure}
        <div
            class="avatar"
            style:left="{avatar.x}px"
            style:top="calc(100% - {viewport.height - avatar.y}px)"
        >
            <AvatarImage
                figure={user.figure}
                gender={user.gender}
                direction={2}
                frame={avatar}
            />
        </div>
    {/if}
    {#if slots[5]}
        <div
            class="bottom-slot"
            style:left="{bottomSlot.x}px"
            style:top="{bottomSlot.y}px"
        >
            <LandingWidget type={slots[5]} />
        </div>
    {/if}
    <div class="footer" aria-hidden="true"></div>
    {#if logoUrl}
        <img
            class="logo pixel-art"
            src={logoUrl}
            alt=""
            style:--logo-left="{logo.x}px"
            style:width="{logo.width}px"
        />
    {/if}
    <div
        class="content"
        style:--content-left="{grid.x}px"
        style:--grid-top="{grid.y}px"
        style:--grid-width="{grid.width}px"
        style:--grid-height="{grid.height}px"
        style:--grid-bottom="{viewport.height - grid.height - grid.y}px"
        style:--grid-inset="{viewport.width - grid.width}px"
        style:--minimum-gap="{gap.min}px"
        style:--column-gap="{gap.column}px"
        style:--row-gap="{rowsGap}px"
        style:--left="{paneWidth('left', grid.leftWidth)}px"
        style:--right="{paneWidth('right', grid.rightWidth)}px"
    >
        <div bind:clientHeight={heights[0]}>
            {#if slots[0]}<LandingWidget type={slots[0]} />{/if}
        </div>
        <div class="columns" class:independent-rows={independentRows}>
            {#each landingColumns as column, index (index)}
                <div class="column">
                    {#each column as slot (slot)}
                        {@const title =
                            slot === 4 || slot === 5 ? sectionTitle(slot) : undefined}
                        <div class="slot" bind:clientHeight={heights[slot - 1]}>
                            {#if title}<LandingSectionTitle
                                    title={i18n.t(title)}
                                    gap={6}
                                />{/if}
                            {#if slots[slot - 1]}<LandingWidget
                                    type={slots[slot - 1]}
                                />{/if}
                        </div>
                    {/each}
                </div>
            {/each}
        </div>
    </div>
</section>

<style>
    .landing {
        background: #aae0f0;
        color: var(--landing-ink);
        text-shadow: var(--landing-shadow);
    }

    .backdrop {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .backdrop img {
        position: absolute;
        bottom: var(--backdrop-inset);
        left: 0;
        max-width: none;
        image-rendering: var(--ui-image-rendering);
    }

    .backdrop .background_gradient {
        width: 100%;
    }

    .backdrop :is(.background_gradient_top, .background_hotel_top) {
        bottom: auto;
        height: max(0px, calc(100% - var(--viewport-height) + 1px));
    }

    .backdrop .background_gradient_top {
        top: -175px;
        width: 100%;
    }

    .backdrop .background_hotel_top {
        top: 0;
    }

    .backdrop .background_right {
        right: 1px;
        left: auto;
    }

    .footer {
        position: absolute;
        inset: auto 0 0;
        height: var(--stage-footer);
        background: #333333;
        pointer-events: none;
    }

    .logo {
        position: absolute;
        top: 0;
        left: var(--logo-left);
        pointer-events: none;
    }

    .avatar,
    .bottom-slot {
        position: absolute;
    }

    .avatar {
        pointer-events: none;
    }

    .content {
        --content-top: var(--grid-top);
        position: absolute;
        top: var(--content-top);
        left: var(--content-left);
        width: min(var(--grid-width), calc(100% - var(--grid-inset) - 10px));
        max-height: min(
            var(--grid-height),
            calc(100% - var(--grid-bottom) - var(--content-top))
        );
        overflow: auto;
    }

    .columns {
        display: grid;
        grid-template-columns: minmax(0, var(--left)) minmax(0, var(--right));
        gap: var(--row-gap)
            clamp(
                var(--minimum-gap),
                calc(var(--column-gap) + 100vw - var(--grid-inset) - var(--grid-width)),
                var(--column-gap)
            );
        margin-top: var(--minimum-gap);
    }

    .column {
        display: grid;
        min-width: 0;
        grid-row: span 2;
        grid-template-rows: subgrid;
    }

    .slot {
        min-height: 1px;
        min-width: 0;
        align-self: start;
    }

    .independent-rows .column {
        display: flex;
        flex-direction: column;
        gap: var(--row-gap);
    }

    @media (max-width: 800px) {
        .content {
            --content-top: max(var(--grid-top), var(--purse-clearance, 0px));
            left: min(var(--content-left), 180px);
            width: calc(100% - min(var(--content-left), 180px) - 12px);
        }

        .columns {
            grid-template-columns: minmax(0, 1fr);
            row-gap: var(--minimum-gap);
        }

        .column {
            display: flex;
            flex-direction: column;
            grid-row: auto;
            gap: var(--minimum-gap);
        }
    }

    @media (max-width: 520px) {
        .content {
            --content-top: max(80px, var(--purse-clearance, 0px));
            left: 16px;
            width: calc(100% - 32px);
            max-height: calc(100% - var(--grid-bottom) - var(--content-top));
        }

        .logo {
            left: 10px;
            max-width: 50px;
        }

        .avatar,
        .bottom-slot {
            display: none;
        }
    }
</style>
