/*
 * Public surface of the room feature cluster — overlays that live on the stage, not
 * windows, so nothing here is in app/features/registry.ts. MainView mounts room overlays,
 * chat and entry prompts. Shared room behaviour stays in features/room; avatar actions,
 * infostand presentation and chat each own their feature state and private components.
 * Subfolders drop the `room` prefix — the path carries it; files keep full names.
 */
export { default as RoomDoorbellView } from './entry/RoomDoorbellView.svelte';
export { default as TradingView } from './trading/TradingView.svelte';
export { default as TradingMinimizedView } from './trading/TradingMinimizedView.svelte';
export { default as TradingNoticeView } from './trading/TradingNoticeView.svelte';
export { default as RoomDoorView } from './entry/RoomDoorView.svelte';
export { default as RoomOverlaysView } from './RoomOverlaysView.svelte';
export { default as ChatView, ChatInput } from './chat';
