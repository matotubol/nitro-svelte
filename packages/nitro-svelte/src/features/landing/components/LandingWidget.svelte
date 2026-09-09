<script lang="ts">
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { landing } from '../landing.state.svelte';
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
    const text = (key: string, fallback: string): string =>
        i18n.t(`${key}.${target}`, i18n.t(key, fallback));
</script>

{#if type === 'promoarticle'}
    <PromoArticleView />
{:else if type === 'catalogpromo' || type === 'catalogpromosmall'}
    {#if target || picture}
        <section class="catalog">
            <h2>{text('landing.view.catalog.promo.title', 'In the shop')}</h2>
            {#if picture}<img
                    src={picture}
                    alt={text('landing.view.catalog.promo.picture.text', '')}
                />{/if}
            <h3>
                {text('landing.view.catalog.promo.caption', 'Discover something new')}
            </h3>
            <p>{text('landing.view.catalog.promo.info', '')}</p>
            <Button
                variant={1}
                class="min-h-6 px-3"
                onclick={() => landing.follow({ kind: 'catalog', page: target })}
                >{text('landing.view.catalog.open.page', 'Open shop')}</Button
            >
        </section>
    {/if}
{:else if type === 'avatarimage'}
    <AvatarImage figure={user.figure} gender={user.gender} direction={2} />
{:else if type === 'welcome'}
    <section class="welcome">
        <h1>
            {i18n.t('landing.view.welcome', 'Welcome, %name%!', {
                name: user.name,
            })}
        </h1>
        <p>
            {i18n.t(
                'landing.view.welcome.info',
                'Meet friends, explore rooms and make yourself at home.',
            )}
        </p>
        <Button
            variant={1}
            class="min-h-6 px-3"
            onclick={() => landing.follow({ kind: 'navigator' })}
            >{i18n.t('navigator.title', 'Rooms')}</Button
        >
    </section>
{/if}

<style>
    h1 {
        font-size: 24px;
        font-weight: bold;
        margin: 0 0 8px;
    }
    h2 {
        font-size: 10px;
        text-transform: uppercase;
        border-bottom: 1px solid #45657566;
        padding-bottom: 5px;
        margin: 0 0 12px;
    }
    h3 {
        font-size: 16px;
        font-weight: bold;
        margin: 8px 0;
    }
    p {
        font-size: 12px;
        white-space: pre-line;
        margin: 0 0 12px;
    }
    img {
        max-width: 100%;
        image-rendering: pixelated;
    }
</style>
