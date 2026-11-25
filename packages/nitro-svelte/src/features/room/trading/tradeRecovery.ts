import { isTradeIdentifier } from '@nitrodevco/nitro-api';
import { readTabValue, writeTabValue } from '#base/runtime/session/tabStorage';

export type TradeHandle = {
    readonly tradeId: string;
    readonly peerId: number;
};

const remembered = new Map<string, TradeHandle>();

export const tradeScope = (server: string, playerId: number): string =>
    JSON.stringify([server, playerId]);

export const rememberTrade = (scope: string, handle: TradeHandle): void => {
    remembered.set(scope, handle);
    writeTabValue('tradeSettlement', JSON.stringify(handle), scope);
};

export const forgetTrade = (scope: string): void => {
    remembered.delete(scope);
    writeTabValue('tradeSettlement', undefined, scope);
};

export const recoverTrade = (scope: string): TradeHandle | undefined => {
    const memory = remembered.get(scope);
    if (memory) return memory;
    const text = readTabValue('tradeSettlement', scope);
    if (!text) return undefined;
    try {
        const value: unknown = JSON.parse(text);
        if (
            typeof value === 'object' &&
            value !== null &&
            'tradeId' in value &&
            isTradeIdentifier(value.tradeId) &&
            'peerId' in value &&
            typeof value.peerId === 'number' &&
            Number.isInteger(value.peerId) &&
            value.peerId > 0 &&
            value.peerId <= 0x7fffffff
        ) {
            const handle = { tradeId: value.tradeId, peerId: value.peerId };
            remembered.set(scope, handle);
            return handle;
        }
    } catch {
        // An interrupted or obsolete browser record cannot identify a trade.
    }
    forgetTrade(scope);
    return undefined;
};
