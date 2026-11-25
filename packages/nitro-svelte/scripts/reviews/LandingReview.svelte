<script lang="ts">
    import LandingView from '../../src/features/landing/LandingView.svelte';
    import ToolbarView from '../../src/app/toolbar/ToolbarView.svelte';
    import { config } from '../../src/runtime/config/config.state.svelte';
    import { i18n } from '../../src/runtime/localization/i18n.state.svelte';
    import { user } from '../../src/features/user/api';
    import { landing } from '../../src/features/landing/landing.state.svelte';
    config.set({
        ...config.values,
        'landing.view.catalog.promo.target': 'frontpage',
        'landing.view.catalog.promo.image.uri': '/assets/landing/right.png',
    });
    i18n.merge({
        'landing.view.catalogpromo.caption': 'From the catalog',
        'landing.view.catalogpromo.info': 'Explore furniture for your room.',
    });
    user.setUserInfo({ ...user.info, name: 'Nitro' });
    landing.receiveArticles([
        {
            id: 1,
            title: 'Welcome to the hotel',
            bodyText:
                'Discover new rooms, catch up with your friends and find your next favourite place.',
            buttonText: 'Explore rooms',
            linkType: 1,
            linkContent: 'navigator/open',
            imageUrl: '/assets/landing/drape.png',
        },
        {
            id: 2,
            title: 'Make it your own',
            bodyText: 'Find something new for your room in the shop.',
            buttonText: 'Visit the shop',
            linkType: 1,
            linkContent: 'catalog/open',
            imageUrl: '',
        },
    ]);
</script>

<div class="absolute inset-0"><LandingView /><ToolbarView /></div>
