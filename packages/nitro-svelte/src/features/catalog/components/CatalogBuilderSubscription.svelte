<script lang="ts">
    import { externalLink, followLink } from '#base/features/navigation/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { catalog } from '../catalog.state.svelte';
    import CatalogText from './CatalogText.svelte';

    const tryPage = $derived(config.getString('builders_club.try_page'));
    const trial = $derived(tryPage && catalog.tree?.byPageName.get(tryPage)?.visible);
    const membership = $derived(config.getString('builders_club.buy_membership_page'));
    const shop = $derived(
        membership || (!trial && config.getString('web.shop.subscription.relativeUrl')),
    );
    function shopLink(url: string) {
        try {
            return externalLink(new URL(url, window.location.href).href);
        } catch {
            return undefined;
        }
    }
    const link = $derived(shop ? shopLink(shop) : undefined);
</script>

<div class="flex h-full items-center justify-center gap-2">
    {#if trial && tryPage}
        <Button
            family="buttonThick"
            variant={3}
            class="h-8 px-4"
            onclick={() => tryPage && catalog.openPageByName(tryPage)}
            ><CatalogText
                text={i18n.t('builder.front_page.try', 'Try Builders Club')}
                textStyle="u_bold"
            /></Button
        >
    {/if}
    {#if link}
        {@const destination = link}
        <Button
            family="buttonThick"
            variant={3}
            class="h-8 px-4"
            onclick={() => followLink(destination)}
            ><CatalogText
                text={i18n.t(
                    membership
                        ? 'builder.front_page.join.sms'
                        : 'builder.front_page.join',
                    'Join Builders Club',
                )}
                textStyle="u_bold"
            /></Button
        >
    {/if}
</div>
