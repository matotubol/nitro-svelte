/**
 * How strongly a room object is picked out on screen (D-W22, D-E40). Written by the UI
 * into `RoomObjectVariableEnum.ObjectHighlight`; the visualization turns it into a tint on
 * the object's own sprite records, so nothing outside the engine touches a pixel.
 */
export enum RoomObjectHighlightEnum {
    None = 0,
    /** a member of the field the room is answering right now — it pulses */
    Member = 1,
    /** the one the pointer is on, told apart from the rest at a glance */
    Focused = 2,
    /** a member of another field of the same dialog — lit steady, so it reads as held, not asked */
    Secondary = 3,
}
