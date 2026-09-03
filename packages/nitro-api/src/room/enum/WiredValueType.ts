/** What kind of thing a wired variable definition holds. */
export enum WiredValueType {
    Integer = 0,
    Decimal = 1,
    Boolean = 2,
    Text = 3,
    Choice = 4,
    /** A durable subject — a player, a furni. */
    Entity = 5,
    Area = 6,
    Position = 7,
    Snapshot = 8,
}
