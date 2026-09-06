<script lang="ts">
    import { avatarEditor as editor } from '../avatarEditor.state.svelte';
    import { AvatarEditorCategory } from '../avatarEditorCategory';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { avatarEditorLayout as layout } from '../avatarEditorLayout.generated';
    const nft = $derived(editor.category === AvatarEditorCategory.Nfts);
    const outfits = $derived(
        nft
            ? editor.nfts
            : editor.hotLooks.filter(outfit => outfit.gender === editor.gender),
    );
    const loaded = $derived(nft ? editor.nftsLoaded : editor.hotLooksLoaded);
</script>

<ScrollArea class="h-full" aria-label={nft ? 'NFT avatars' : 'Hot looks'}>
    {#if !loaded}<p role="status" class="p-4">
            Waiting for {nft ? 'NFT avatars' : 'hot looks'}…
        </p>
    {:else if !outfits.length}<p class="p-4">
            {nft ? 'You do not have any NFT avatars.' : 'No hot looks available.'}
        </p>{/if}
    <div
        class="grid gap-1"
        style:grid-template-columns={`repeat(auto-fill, ${layout.outfit.width}px)`}
        style:grid-auto-rows={`${layout.outfit.height}px`}
    >
        {#each outfits as outfit, index (index)}
            <Button
                variant={3}
                title={nft && 'tokenId' in outfit
                    ? `NFT ${outfit.tokenId}`
                    : `Hot look ${index + 1}`}
                class="grid h-full place-items-center overflow-hidden p-0"
                aria-label={nft && 'tokenId' in outfit
                    ? `NFT ${outfit.tokenId}`
                    : `Hot look ${index + 1}`}
                aria-pressed={'id' in outfit
                    ? editor.selectedNft?.id === outfit.id
                    : editor.figure === outfit.figure}
                onclick={() => {
                    if ('id' in outfit) editor.selectNft(String(outfit.id));
                    else editor.loadOutfit(outfit);
                }}
            >
                <AvatarImage
                    figure={outfit.figure}
                    gender={outfit.gender}
                    direction={4}
                    scale={0.5}
                    crop="imager"
                    offsetY={0}
                />
                {#if 'tokenId' in outfit}<span class="max-w-full truncate text-[10px]"
                        >#{outfit.tokenId}</span
                    >{/if}
            </Button>
        {/each}
    </div>
</ScrollArea>
