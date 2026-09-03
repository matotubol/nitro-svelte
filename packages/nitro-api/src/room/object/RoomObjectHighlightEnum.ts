/**
 * How strongly a room object is picked out on screen (D-W22). Written by the UI into
 * `RoomObjectVariableEnum.ObjectHighlight`; the visualization turns it into a tint on the
 * object's own sprite records, so nothing outside the engine touches a pixel.
 */
export enum RoomObjectHighlightEnum {
    None = 0,
    /** one of several things the room is being asked about */
    Member = 1,
    /** the one the pointer is on, told apart from the rest at a glance */
    Focused = 2,
}
