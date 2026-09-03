import type {
    WiredEasing,
    WiredMovementKind,
    WiredSubjectKind,
} from '@nitrodevco/nitro-api';

/**
 * One row of a WiredMovements packet. Fixed width whatever moved: the wire states one
 * shape and the reader switches on `kind` afterwards, so a new kind costs a case, not a
 * parser.
 */
export interface IWiredMovement {
    kind: WiredMovementKind;
    objectId: number;
    sourceX: number;
    sourceY: number;
    /** Altitude in tiles; the wire carries centi-units so a height is never a string. */
    sourceZ: number;
    targetX: number;
    targetY: number;
    targetZ: number;
    durationMs: number;
    easing: WiredEasing;
    /** Eighths of a turn, as the wire's byte. */
    bodyRotation: number;
    headRotation: number;
    /** Reserved for a move that follows another subject; unused in v1. */
    anchorKind: WiredSubjectKind;
    anchorId: number;
}
