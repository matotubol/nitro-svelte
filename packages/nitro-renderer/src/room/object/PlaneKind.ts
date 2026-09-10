/*
 * The one plane-kind value set.
 *
 * RoomPlaneParser emits these numbers, RoomLogic compares against them and the
 * scene layer keys its nodes and visibility map by them. They were previously
 * declared twice — here and as PLANE_TYPE in stage/scene/PlaneNode — with FLOOR
 * and WALL carrying opposite values, correct only because RoomStage translated
 * between the two by hand. CONTRIBUTION.md (Reuse, contracts and packets): "Use
 * one canonical enum or `as const` value set."
 *
 * BILLBOARD is parser-only: the scene never builds a node for it.
 */
export const PlaneKind = {
    UNDEFINED: 0,
    FLOOR: 1,
    WALL: 2,
    LANDSCAPE: 3,
    BILLBOARD: 4,
} as const;

export type PlaneKind = (typeof PlaneKind)[keyof typeof PlaneKind];
