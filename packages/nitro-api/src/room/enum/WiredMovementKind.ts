/** What one row of a WiredMovements packet moves. The number is the wire's leading byte. */
export enum WiredMovementKind {
    Avatar = 0,
    FloorItem = 1,
    WallItem = 2,
    /** A turn in place: only the row's two rotations mean anything. */
    Direction = 3,
}
