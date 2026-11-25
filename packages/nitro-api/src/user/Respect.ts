export enum RespectAction {
    Read = 0,
    Give = 1,
    Refill = 2,
}

export enum RespectStatus {
    Snapshot = 0,
    Granted = 1,
    Invalid = 2,
    Exhausted = 3,
    RefillUnavailable = 4,
    InsufficientDuckets = 5,
    DayChanged = 6,
    NotInRoom = 7,
    Restricted = 8,
    Conflict = 9,
    Unresolved = 10,
}
