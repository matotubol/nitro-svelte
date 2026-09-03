/*
 * Public surface of the inventory feature: the default export is the root view
 * FeatureHost mounts. Everything else in this folder is feature-private — the wire
 * bridges are reached by features/background.svelte.ts through their own paths, which is
 * how every background-registered handler is wired.
 */
export { default } from './InventoryView.svelte';
