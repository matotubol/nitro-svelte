/*
 * Public surface of the navigator feature: the default export is the root view
 * FeatureHost mounts. Everything else in this folder is feature-private — the door
 * prompt and the doorbell deliberately are NOT here, because room entry outlives this
 * window and lives in features/room + features/room/entry.
 */
export { default } from './NavigatorView.svelte';
