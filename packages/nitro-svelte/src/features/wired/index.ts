/*
 * Public surface of the wired feature: the default export is the root view FeatureHost
 * mounts, which draws its own FloatingPanel and the dialogs beside it (D-E31). Everything
 * else here is feature-private — the picking state and its policy are features/room, because
 * a room policy drives them.
 */
export { default } from './WiredView.svelte';
