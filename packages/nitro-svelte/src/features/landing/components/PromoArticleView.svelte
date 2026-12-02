<script lang="ts">
    import { fade } from 'svelte/transition';

    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import IlluminaButton from '#base/ui/controls/IlluminaButton.svelte';

    import { followLink } from '#base/features/navigation/api';
    import { landing } from '../landing.state.svelte';
    import { landingImage, landingLink } from '../landingLinks';
    import LandingSectionTitle from './LandingSectionTitle.svelte';

    const article = $derived(landing.articles.at(landing.selected));
    const link = $derived(
        article ? landingLink(article.linkType, article.linkContent) : undefined,
    );
    const image = $derived(
        landingImage(
            article?.imageUrl ?? '',
            config.getString('image.library.url') ?? '',
        ),
    );
    const title = $derived(i18n.t('landing.view.promo.article.header', 'Latest news'));
</script>

{#if article}
    <section class="relative min-w-0" aria-label={title}>
        <LandingSectionTitle {title} />
        <nav
            class="disks"
            aria-label={i18n.t(
                'promo.article.widget.tooltip.go.to.article',
                'Choose an article',
            )}
        >
            {#each landing.articles as item, index (index)}
                <button
                    type="button"
                    class="disk"
                    aria-label={item.title}
                    aria-pressed={landing.selected === index}
                    onclick={() => landing.selectArticle(index)}
                ></button>
            {/each}
        </nav>
        {#key article}
            <div class="article" in:fade={{ duration: 500 }}>
                <div class="article-image">
                    {#if image}<img class="pixel-art" src={image} alt="" />{/if}
                </div>
                <div class="min-w-0">
                    <h3 class="text-style-headline-big leading-6 break-words">
                        {article.title}
                    </h3>
                    <p class="mt-1.5 text-xs leading-4 break-words whitespace-pre-line">
                        {article.bodyText}
                    </p>
                    {#if link && article.buttonText}
                        <div class="mt-1 -ml-[10px]">
                            {#if link.kind === 'external'}
                                <IlluminaButton href={link.url}
                                    >{article.buttonText}</IlluminaButton
                                >
                            {:else}
                                <IlluminaButton onclick={() => followLink(link)}
                                    >{article.buttonText}</IlluminaButton
                                >
                            {/if}
                        </div>
                    {/if}
                </div>
            </div>
        {/key}
    </section>
{/if}

<style>
    .disks {
        position: absolute;
        z-index: 1;
        top: 23px;
        left: 10px;
        display: flex;
        gap: 2px;
    }

    .disk {
        width: 8px;
        height: 8px;
        background: url('/assets/landing/progress_disk_flat_off.png') no-repeat;
        image-rendering: var(--ui-image-rendering);
        cursor: pointer;
    }

    .disk:is(:hover, [aria-pressed='true']) {
        background-image: url('/assets/landing/progress_disk_flat_on.png');
    }

    .disk:focus-visible {
        outline: 1px solid currentColor;
    }

    .article {
        display: grid;
        grid-template-columns: minmax(0, 150px) minmax(0, 1fr);
        gap: 10px;
        padding-left: 10px;
    }

    .article-image {
        padding-top: 18px;
    }

    .article-image img {
        max-width: 100%;
    }

    @media (max-width: 520px) {
        .disks {
            position: static;
            margin: 5px 0 8px 10px;
        }

        .article {
            grid-template-columns: minmax(0, 1fr);
            padding-right: 10px;
        }

        .article-image {
            padding-top: 0;
        }

        .article-image:empty {
            display: none;
        }
    }
</style>
