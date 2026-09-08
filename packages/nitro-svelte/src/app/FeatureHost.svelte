<script lang="ts">
    import { NitroLogger } from '@nitrodevco/nitro-api';
    import type { Component } from 'svelte';

    import type { FeatureName } from '#base/app/features/registry';
    import { isFeatureName, loadFeature } from '#base/app/features/registry';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';

    // Windows open/close drives feature mount/unmount: subscriptions and DOM
    // die with the window (listen() cleanup), while each feature's state
    // singleton persists — reopening is instant and keeps loaded data.
    const open = $derived(windows.visible.filter(isFeatureName));

    const load = (name: FeatureName): Promise<Component> =>
        loadFeature(name).catch((error: unknown) => {
            NitroLogger.error(`Feature chunk "${name}" failed to load`, error);

            throw error;
        });
</script>

{#snippet panel(
    name: FeatureName,
    message: string,
    error: unknown,
    action: string,
    act: () => void,
)}
    <FloatingPanel id={name} title={i18n.t(`${name}.title`, name)}>
        <div class="flex w-64 flex-col items-start gap-3 text-sm text-white">
            <span>{message}</span>
            <span class="text-xs break-all text-white/50">{String(error)}</span>
            <button
                type="button"
                class="cursor-pointer rounded bg-neutral-700 px-4 py-1.5 hover:bg-neutral-600"
                onclick={act}
            >
                {action}
            </button>
        </div>
    </FloatingPanel>
{/snippet}

{#each open as name (name)}
    <svelte:boundary
        onerror={error => NitroLogger.error(`Feature "${name}" crashed`, error)}
    >
        {#await load(name) then View}
            <View />
        {:catch error}
            <!-- Reload, not retry: the browser's module map remembers a failed import
                 against its URL, so re-importing the same chunk rejects out of that map
                 without a request. Only a new document can reach a new build's hash. -->
            {@render panel(
                name,
                'This window could not load. The page needs reloading to pick it up.',
                error,
                'Reload the page',
                () => window.location.reload(),
            )}
        {/await}

        {#snippet failed(error: unknown, reset: () => void)}
            {@render panel(
                name,
                'This window stopped working.',
                error,
                'Try again',
                reset,
            )}
        {/snippet}
    </svelte:boundary>
{/each}
