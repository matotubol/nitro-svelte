import { createRequestId } from '#base/runtime/session/requestId';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.unstubAllGlobals();
});

it.each([
    { requestId: createRequestId(), offerId: 17, extraParam: 'blue', quantity: 3 },
    {
        kind: 'gift' as const,
        requestId: createRequestId(),
        offerId: 17,
        extraParam: 'blue',
        recipient: 'Ada',
        message: 'Hi',
        wrapSpriteId: 3372,
        box: 1,
        ribbon: 0,
        showSender: false,
    },
    { kind: 'openGift' as const, requestId: createRequestId(), wrapperId: 42 },
])(
    'recovers the frozen command from tab storage after reload, and clears it on settlement',
    async command => {
        const storage = new Map<string, string>();
        vi.stubGlobal('sessionStorage', {
            getItem: (key: string) => storage.get(key) ?? null,
            setItem: (key: string, value: string) => storage.set(key, value),
            removeItem: (key: string) => storage.delete(key),
        });
        const original = await import('../catalogPendingPurchase');
        const scope = original.purchaseScope('wss://hotel.example', 42);
        original.savePurchase(scope, command);
        vi.resetModules();
        const restored = await import('../catalogPendingPurchase');
        expect(restored.readPurchase(scope)).toEqual(command);
        expect(
            restored.readPurchase(restored.purchaseScope('wss://hotel.example', 43)),
        ).toBeUndefined();
        restored.forgetPurchase(scope);
        expect(storage.size).toBe(0);
    },
);
