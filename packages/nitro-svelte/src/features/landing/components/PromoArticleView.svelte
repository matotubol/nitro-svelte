<script lang="ts">
    import { fade } from 'svelte/transition';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { landing } from '../landing.state.svelte';
    import { landingImage, landingLink } from '../landingLinks';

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
</script>

{#if article}
    <section aria-label={i18n.t('landing.view.promo.article.header', 'Latest news')}>
        <h2>{i18n.t('landing.view.promo.article.header', 'Latest news')}</h2>
        <nav
            aria-label={i18n.t(
                'promo.article.widget.tooltip.go.to.article',
                'Choose an article',
            )}
        >
            {#each landing.articles as item, index (index)}
                <button
                    type="button"
                    class:active={landing.selected === index}
                    aria-label={item.title}
                    aria-pressed={landing.selected === index}
                    onclick={() => landing.selectArticle(index)}
                ></button>
            {/each}
        </nav>
        {#key article}
            <div class="article" in:fade={{ duration: 500 }}>
                {#if image}<img src={image} alt="" />{/if}
                <div class="copy">
                    <h3>{article.title}</h3>
                    <p>{article.bodyText}</p>
                    {#if link?.kind === 'external'}
                        <a href={link.url} target="_blank" rel="noopener noreferrer"
                            >{article.buttonText}</a
                        >
                    {:else if link}
                        <Button
                            variant={1}
                            class="min-h-6 px-3"
                            onclick={() => landing.follow(link)}
                            >{article.buttonText}</Button
                        >
                    {/if}
                </div>
            </div>
        {/key}
    </section>
{/if}

<style>
    section {
        min-width: 0;
    }
    h2 {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 9px;
        text-transform: uppercase;
        margin: 0 0 5px;
    }
    h2::before,
    h2::after {
        content: '';
        height: 3px;
        border-top: 1px solid #fff9;
        border-bottom: 1px solid #45657566;
    }
    h2::before {
        width: 12px;
    }
    h2::after {
        flex: 1;
    }
    nav {
        display: flex;
        gap: 2px;
        margin-left: 10px;
        height: 16px;
    }
    nav button {
        cursor: pointer;
        width: 8px;
        height: 8px;
        padding: 0;
        border-radius: 50%;
        background: #7192a1;
        border: 1px solid #39535e;
    }
    nav button.active,
    nav button:hover {
        background: white;
    }
    .article {
        display: flex;
        gap: 15px;
        padding: 5px 10px;
        align-items: flex-start;
    }
    img {
        width: 120px;
        max-height: 150px;
        object-fit: contain;
        image-rendering: pixelated;
    }
    .copy {
        flex: 1;
        min-width: 0;
    }
    h3 {
        font-size: 16px;
        font-weight: bold;
        margin: 0 0 8px;
    }
    p {
        white-space: pre-line;
        overflow-wrap: anywhere;
        margin: 0 0 10px;
        font-size: 12px;
    }
    a {
        display: inline-block;
        font-size: 12px;
        text-decoration: underline;
        font-weight: bold;
    }
</style>
