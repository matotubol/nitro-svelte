/*
 * The room policy modules, in the order RoomState installs them.
 *
 * They live here rather than in RoomPolicy.ts because every module imports room
 * state, and room state used to import the list back — a static value cycle across
 * six modules (CONTRIBUTION.md: "Avoid cycles, deep sibling imports and
 * compatibility re-export trees"). The domain entry point hands the list to
 * RoomState instead, so nothing on the state side reaches back into a policy.
 */
import type { RoomPolicyModule } from './RoomPolicy';
import { roomBuildPolicy } from './roomBuild.policy';
import { roomCameraPolicy } from './roomCamera.policy';
import { roomCursorPolicy } from './roomCursor.policy';
import { roomPickPolicy } from './roomPick.policy';
import { roomPointerPolicy } from './roomPointer.policy';
import { roomSelectionPolicy } from './roomSelection.policy';
import { roomUsePolicy } from './roomUse.policy';

/*
 * ORDER IS BEHAVIOUR — do not sort this list. Registration order is subscription order,
 * and the room bus dispatches listeners in the order they subscribed.
 *
 * Selection must run before the pointer policy. Both handle `object-mouse` CLICK. The
 * pointer policy commits a build gesture, which lowers
 * `roomSelection.setOperationActive(false)`; if selection ran second it would see the
 * gate already down and read the same click as "clicked the room background",
 * deselecting the item that was just placed.
 *
 * The pick policy sits between them (D-W18): while a pick is running it is the only one
 * that acts, because both neighbours check `roomPick.isPicking` and stand down.
 *
 * roomUsePolicy's position is the one that is free: `object-state-changed` is its alone.
 */
export const ROOM_POLICY_MODULES: readonly RoomPolicyModule[] = [
    roomSelectionPolicy,
    roomPickPolicy,
    roomPointerPolicy,
    roomUsePolicy,
    roomCursorPolicy,
    roomCameraPolicy,
    roomBuildPolicy,
];
