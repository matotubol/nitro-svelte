/*
 * Public surface of the room feature cluster — overlays that live on the stage, not
 * windows, so nothing here is in features/registry.ts: MainView mounts the widgets layer
 * and the two entry overlays, RoomStageHost the build mover icon. Behaviour stays in
 * core/room (build and doors must not stop working when a panel closes); these folders
 * are chrome only. Subfolders drop the `room` prefix — the path carries it; files keep
 * full names.
 */
export { default as RoomDoorbellView } from './entry/RoomDoorbellView.svelte';
export { default as RoomDoorView } from './entry/RoomDoorView.svelte';
export { default as RoomMoverIcon } from './build/RoomMoverIcon.svelte';
export { default as RoomWidgetsView } from './widgets/RoomWidgetsView.svelte';
