/*
 * Public surface of the catalog feature: the default export is the root view
 * FeatureHost mounts. Everything else in this folder is feature-private —
 * other features import from state.svelte.ts ONLY via this index if a cross-
 * feature need ever appears (and think twice before adding one).
 */
export { default } from './CatalogView.svelte';
