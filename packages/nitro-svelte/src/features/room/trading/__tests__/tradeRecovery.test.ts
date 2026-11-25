import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
});

it('restores only a status lookup after a tab reload for the same hotel and player', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
    });
    const previous = await import('../tradeRecovery');
    const scope = previous.tradeScope('wss://hotel.test', 7);
    const handle = { tradeId: '12345678-4321-4321-8321-112345678901', peerId: 8 };
    previous.rememberTrade(scope, handle);
    vi.resetModules();
    const fresh = await import('../tradeRecovery');
    expect(fresh.recoverTrade(scope)).toEqual(handle);
    expect(fresh.recoverTrade(fresh.tradeScope('wss://hotel.test', 9))).toBeUndefined();
    expect(fresh.recoverTrade(fresh.tradeScope('wss://other.test', 7))).toBeUndefined();
    fresh.forgetTrade(scope);
    expect(storage.size).toBe(0);
});
