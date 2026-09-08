import { tradingHandler } from '../trading.handler.svelte';
export const mountTradingHandlers = (): (() => void) => $effect.root(tradingHandler);
