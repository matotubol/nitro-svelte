<script lang="ts">
    import { TimerBag } from '#base/lib/TimerBag';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import { trading } from './trading.state.svelte';

    const warning = $derived(trading.nameWarning);
    const timer = new TimerBag();
    let secondsLeft = $state(0);

    $effect(() => {
        if (!warning) return;
        const unlockAt = warning.unlockAt;
        const remaining = () => Math.max(0, Math.ceil((unlockAt - Date.now()) / 1000));
        const initial = remaining();
        secondsLeft = initial;
        if (!initial) return;

        const handle = timer.interval(() => {
            const seconds = remaining();
            secondsLeft = seconds;
            if (!seconds) timer.clearInterval(handle);
        }, 250);
        return () => timer.clearInterval(handle);
    });

    const close = () => trading.dismissNameWarning();
</script>

{#snippet names(title: string, matches: readonly string[])}
    {#if matches.length}
        <section>
            <h2 class="text-style-u-bold">{title}</h2>
            <ul class="mt-[3px] max-h-[110px] overflow-auto">
                {#each matches as name (name)}<li>{name}</li>{/each}
            </ul>
        </section>
    {/if}
{/snippet}

{#if warning}
    <ModalDialog
        title={i18n.t('inventory.trading.namescam.title', 'Similar player name')}
        width={356}
        variant={3}
        frameTint="#d43d59"
        modal={false}
        busy={secondsLeft > 0}
        contentInsets={{ top: 36, horizontal: 3, bottom: 3 }}
        draggable
        onclose={close}
    >
        <div
            class="text-style-u-regular flex flex-col gap-2 px-[10px] pt-2 pb-[10px] leading-4"
        >
            <p role="alert">
                {i18n.t(
                    'inventory.trading.namescam.warning',
                    '%trader_name% has a name that looks like another player’s. Check who you’re trading with before continuing.',
                    { trader_name: warning.name },
                )}
            </p>
            <Border
                variant={4}
                tint="#f1f1f1"
                class="flex h-[58px] items-center overflow-hidden"
            >
                <span
                    class="grid h-full w-[63px] shrink-0 place-items-center overflow-hidden"
                >
                    {#if warning.avatar?.figure}
                        <AvatarImage
                            figure={warning.avatar.figure}
                            gender={warning.avatar.gender}
                            direction={2}
                            headOnly
                            frame={{ width: 63, height: 58 }}
                        />
                    {/if}
                </span>
                <div class="min-w-0">
                    <span
                        >{i18n.t(
                            'inventory.trading.namescam.trader',
                            'Trading with',
                        )}</span
                    >
                    <strong
                        class="text-style-u-bold block truncate"
                        title={warning.name}>{warning.name}</strong
                    >
                </div>
            </Border>
            {@render names(
                i18n.t(
                    'inventory.trading.namescam.similar_in_room',
                    'Similar names in this room',
                ),
                warning.roomMatches,
            )}
            {@render names(
                i18n.t(
                    'inventory.trading.namescam.similar_in_friends',
                    'Similar names in your friends list',
                ),
                warning.friendMatches,
            )}
            <div class="relative flex items-center justify-center">
                <Button
                    variant={3}
                    class="h-[26px] w-[58px]"
                    disabled={secondsLeft > 0}
                    onclick={close}
                >
                    {i18n.t('inventory.trading.namescam.close', 'Close')}
                </Button>
                {#if secondsLeft > 0}
                    <span class="absolute left-[calc(50%+38px)]">
                        {i18n.t(
                            'inventory.trading.namescam.close_countdown',
                            '%seconds%s',
                            { seconds: String(secondsLeft) },
                        )}
                    </span>
                {/if}
            </div>
        </div>
    </ModalDialog>
{/if}
