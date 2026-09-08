import { CatalogPublishedMessage } from '@nitrodevco/nitro-packets';
import { afterEach, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { catalog } from '../catalog.state.svelte';
import { mountCatalogHandlers } from './catalogHandlersHarness.svelte';

let dispose: (() => void) | undefined;
afterEach(() => {
    dispose?.();
    connectionScope.reset();
    vi.restoreAllMocks();
});

it('keeps republish invalidation subscribed while the catalog window is closed', () => {
    const release = vi.fn();
    const subscribe = vi.spyOn(socket, 'subscribe').mockReturnValue(release);
    dispose = mountCatalogHandlers();
    flushSync();
    const published = subscribe.mock.calls.find(
        ([packet]) => packet === CatalogPublishedMessage,
    )?.[1];
    expect(published).toBeTypeOf('function');
    const invalidate = vi.spyOn(catalog, 'invalidateIndex');

    windows.show('catalog');
    windows.hide('catalog');
    flushSync();
    expect(release).not.toHaveBeenCalled();
    published!({});
    expect(invalidate).toHaveBeenCalledOnce();

    dispose();
    dispose = undefined;
    expect(release).toHaveBeenCalledTimes(subscribe.mock.calls.length);
});
