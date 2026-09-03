/*
 * Public surface of the wired feature: the default export is the root view the shell
 * mounts inside ui/DockRail (D-W17). Everything else here is feature-private — the
 * picking state and its policy are core/room, because a room policy drives them.
 */
export { default } from './WiredView.svelte';
