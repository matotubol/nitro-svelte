import { createRequestId } from '#base/runtime/session/requestId';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.unstubAllGlobals();
});

it('recovers the frozen command from tab storage after reload, and clears it on settlement', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
    });
    const original = await import('../catalogPendingPurchase');
    const scope = original.purchaseScope('wss://hotel.example', 42);
    const command = {
        requestId: createRequestId(),
        offerId: 17,
        extraParam: 'blue',
        quantity: 3,
    };
    original.savePurchase(scope, command);
    vi.resetModules();
    const restored = await import('../catalogPendingPurchase');
    expect(restored.readPurchase(scope)).toEqual(command);
    expect(
        restored.readPurchase(restored.purchaseScope('wss://hotel.example', 43)),
    ).toBeUndefined();
    restored.forgetPurchase(scope);
    expect(storage.size).toBe(0);
});
