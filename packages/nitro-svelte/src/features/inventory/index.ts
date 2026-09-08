/*
 * Public surface of the inventory feature: the default export is the root view
 * FeatureHost mounts. Everything else in this folder is feature-private — the wire
 * session group is exposed by handlers/register.svelte.ts. Packet modules stay private.
 */
export { default } from './InventoryView.svelte';
