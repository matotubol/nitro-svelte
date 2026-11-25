<script lang="ts">
    import { user } from '#base/features/user/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import IlluminaButton from '#base/ui/controls/IlluminaButton.svelte';

    import { followLink } from '#base/features/navigation/api';
    import { landingImage } from '../landingLinks';
    import PromoArticleView from './PromoArticleView.svelte';

    const { type }: { type: string } = $props();
    const target = $derived(
        config.getString('landing.view.catalog.promo.target') ?? '',
    );
    const picture = $derived(
        landingImage(
            config.getString('landing.view.catalog.promo.image.uri') ?? '',
            config.getString('image.library.url') ?? '',
        ),
    );
    const text = (key: string, originalKey: string, fallback: string): string => {
        const base = `landing.view.catalog.${key}`;
        return i18n.t(`${base}.${target}`, i18n.t(base, i18n.t(originalKey, fallback)));
    };
</script>

{#if type === 'promoarticle'}
    <PromoArticleView />
{:else if type === 'catalogpromo' || type === 'catalogpromosmall'}
    {#if target || picture}
        <section class="catalog" class:small={type === 'catalogpromosmall'}>
            <div class="catalog-content">
                <h2 class="text-style-u-headline-small leading-6">
                    {text(
                        'promo.caption',
                        'landing.view.catalogpromo.caption',
                        'Discover something new',
                    )}
                </h2>
                <div class="catalog-info">
                    {#if picture && type === 'catalogpromosmall'}<img
                            class="pixel-art"
                            src={picture}
                            alt=""
                        />{/if}
                    <p class="text-xs leading-4 whitespace-pre-line">
                        {text('promo.info', 'landing.view.catalogpromo.info', '')}
                    </p>
                </div>
                <div class="-ml-[11px]">
                    <IlluminaButton
                        onclick={() => followLink({ kind: 'catalog', page: target })}
                    >
                        {text(
                            'open.page',
                            type === 'catalogpromosmall'
                                ? 'landing.view.catalogpromo.button'
                                : 'landing.view.catalogpromo.opencatalog',
                            'Open shop',
                        )}
                    </IlluminaButton>
                </div>
            </div>
            {#if picture && type === 'catalogpromo'}
                <figure class="catalog-figure">
                    <img class="pixel-art" src={picture} alt="" />
                    {#if i18n.t('landing.view.catalog.promo.picture.text', '')}
                        <figcaption class="text-xs">
                            {i18n.t('landing.view.catalog.promo.picture.text', '')}
                        </figcaption>
                    {/if}
                </figure>
            {/if}
        </section>
    {/if}
{:else if type === 'avatarimage' && user.figure}
    <AvatarImage figure={user.figure} gender={user.gender} direction={2} />
{:else if type === 'welcome'}
    <section class="welcome">
        <h1 class="text-style-headline-big leading-6">
            {i18n.t('landing.view.welcome', 'Welcome, %name%!', { name: user.name })}
        </h1>
        <p class="mt-[5px] text-xs leading-4 whitespace-pre-line">
            {i18n.t(
                'landing.view.welcome.info',
                'Meet friends, explore rooms and make yourself at home.',
            )}
        </p>
        <div class="-ml-[11px]">
            <IlluminaButton onclick={() => followLink({ kind: 'navigator' })}>
                {i18n.t('navigator.title', 'Rooms')}
            </IlluminaButton>
        </div>
    </section>
{/if}

<style>
    .welcome {
        padding: 8px 10px 0;
    }

    .catalog {
        display: flex;
        min-width: 0;
        align-items: start;
        gap: 5px;
    }

    .catalog-content {
        min-width: 0;
        flex: 1;
        padding: 9px 0 0 11px;
    }

    .catalog.small {
        display: block;
        max-width: 250px;
    }

    .small .catalog-content {
        padding: 0;
    }

    .catalog-info {
        margin-top: 5px;
    }

    .small .catalog-info {
        display: flex;
        gap: 6px;
    }

    .small .catalog-info img {
        max-width: 120px;
        max-height: 120px;
        object-fit: contain;
    }

    .catalog-figure {
        width: min(42%, 226px);
        padding: 11px 0 0;
        text-align: center;
    }

    .catalog-figure img {
        margin-inline: auto;
        max-width: 100%;
    }

    :is(.catalog-info, .catalog-figure) img {
        align-self: flex-start;
        object-position: top left;
    }
</style>
