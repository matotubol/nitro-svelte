<script lang="ts">
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import LandingWidget from './components/LandingWidget.svelte';
    import { landingImage } from './landingLinks';

    const layers = [
        'background_back',
        'background_front',
        'background_gradient_top',
        'background_gradient',
        'background_right',
        'background_horizon',
        'background_hotel_top',
        'background_left',
        'background_left_bottom',
    ] as const;
    const library = $derived(config.getString('image.library.url') ?? '');
    const backgrounds = $derived(
        layers.flatMap(name => {
            const prefix = `landing.view.${name}`;
            if (
                config.values[`${prefix}.visible`] === false ||
                config.getString(`${prefix}.visible`) === 'false'
            )
                return [];
            const source =
                config.getString(`${prefix}.uri`) ??
                (name === 'background_hotel_top'
                    ? '${image.library.url}reception/reception_backdrop_hotel_top_stretch.png'
                    : '');
            const url = landingImage(source, library);
            return url ? [{ name, url }] : [];
        }),
    );
    const logo = $derived(
        landingImage(
            config.getString('landing.view.logo.uri') ??
                '${image.library.url}reception/reception_logo_drape.png',
            library,
        ),
    );
    // AS3: header slot 1, columns 2/4 and 3/5, separate bottom-left slot 6.
    const defaults = ['welcome', 'promoarticle', 'catalogpromo', '', '', ''];
    const slots = $derived(
        defaults.map((fallback, index) => {
            const value =
                config.values[`landing.view.dynamic.slot.${index + 1}.widget`];
            return typeof value === 'string' ? value : fallback;
        }),
    );
    const paneWidth = (key: string, fallback: number): number =>
        Math.max(180, Math.min(1000, config.getNumber(key) ?? fallback));
</script>

<section
    class="landing pointer-events-auto absolute inset-0 overflow-hidden"
    aria-label={i18n.t('landing.view.title', 'Hotel view')}
>
    <div class="backgrounds" aria-hidden="true">
        {#each backgrounds as layer (layer.name)}
            <img class={layer.name} src={layer.url} alt="" />
        {/each}
        {#if logo}<img class="logo" src={logo} alt="" />{/if}
    </div>
    <div
        class="content"
        style:--left="{paneWidth('landing.view.dynamic.leftPaneWidth', 500)}px"
        style:--right="{paneWidth('landing.view.dynamic.rightPaneWidth', 250)}px"
    >
        {#if slots[0]}<div class="heading"><LandingWidget type={slots[0]} /></div>{/if}
        <div class="columns">
            {#each [[1, 3], [2, 4]] as column, columnIndex (columnIndex)}
                <div class="column">
                    {#each column as index (index)}
                        {#if slots[index]}
                            <div class="slot">
                                {#if index >= 3 && (config.values[`landing.view.dynamic.slot.${index + 1}.separator`] === true || config.getString(`landing.view.dynamic.slot.${index + 1}.separator`) === 'true')}
                                    <h2>
                                        {i18n.t(
                                            config.getString(
                                                `landing.view.dynamic.slot.${index + 1}.title`,
                                            ) ?? '',
                                        )}
                                    </h2>
                                {/if}
                                <LandingWidget type={slots[index]} />
                            </div>
                        {/if}
                    {/each}
                </div>
            {/each}
        </div>
    </div>
    <div class="avatar">
        <AvatarImage figure={user.figure} gender={user.gender} direction={2} />
    </div>
    {#if slots[5]}<div class="bottom-slot"><LandingWidget type={slots[5]} /></div>{/if}
</section>

<style>
    .landing {
        background: #aae0f0;
        color: #244454;
        padding-bottom: 70px;
    }
    .backgrounds {
        position: absolute;
        inset: 0;
        pointer-events: none;
        overflow: hidden;
    }
    .backgrounds img {
        position: absolute;
        image-rendering: pixelated;
        max-width: none;
    }
    .background_back,
    .background_front {
        left: 0;
        bottom: 38px;
    }
    .background_gradient_top {
        top: 0;
        width: 100%;
    }
    .background_gradient {
        bottom: 38px;
        width: 100%;
    }
    .background_right {
        right: 0;
        bottom: 38px;
    }
    .background_horizon,
    .background_left,
    .background_left_bottom {
        left: 0;
        bottom: 38px;
    }
    .background_hotel_top {
        left: 0;
        top: 0;
        height: 100%;
        width: 123px;
    }
    .backgrounds .logo {
        left: 100px;
        top: 0;
        width: 145px;
    }
    .content {
        position: relative;
        margin-left: 256px;
        padding: 30px 25px 30px 0;
        height: 100%;
        overflow: auto;
    }
    .heading {
        margin-bottom: clamp(10px, 6vh, 80px);
        max-width: calc(var(--left) + var(--right) + 60px);
    }
    .columns {
        display: grid;
        grid-template-columns: minmax(0, var(--left)) minmax(0, var(--right));
        gap: clamp(10px, 4vw, 60px);
    }
    .column {
        display: flex;
        flex-direction: column;
        gap: clamp(10px, 5vh, 50px);
        min-width: 0;
    }
    .slot:has(:global(section)) {
        padding: 12px;
        background: #aae0f0f2;
        border-radius: 4px;
    }
    h2 {
        font-size: 12px;
        border-bottom: 1px solid #45657566;
        margin-bottom: 10px;
    }
    .avatar {
        position: absolute;
        left: 109px;
        bottom: 90px;
        pointer-events: none;
    }
    .bottom-slot {
        position: absolute;
        left: 120px;
        bottom: 200px;
    }
    @media (max-width: 800px) {
        .content {
            margin-left: 180px;
        }
        .columns {
            grid-template-columns: minmax(0, 1fr);
        }
    }
    @media (max-width: 520px) {
        .content {
            margin-left: 20px;
            padding-top: 80px;
        }
        .backgrounds .logo {
            left: 10px;
            width: 50px;
        }
        .avatar,
        .bottom-slot {
            display: none;
        }
    }
</style>
