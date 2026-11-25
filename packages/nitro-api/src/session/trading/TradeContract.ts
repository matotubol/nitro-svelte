export enum TradeAction {
    Add = 0,
    Remove = 1,
    Lock = 2,
    Unlock = 3,
    Confirm = 4,
    Cancel = 5,
    Status = 6,
}

export enum TradeStage {
    Offering = 1,
    Confirming = 2,
    Settling = 3,
    Completed = 4,
    Closed = 5,
}

export enum TradeActionResult {
    Applied = 0,
    NotOpen = 1,
    NotParticipant = 2,
    WrongStage = 3,
    ItemUnavailable = 4,
    TooManyItems = 5,
    Completed = 6,
    Closed = 7,
    TooManyGroups = 8,
    EmptyOffer = 9,
    StaleRevision = 10,
    Pending = 11,
    SettlementRefused = 12,
}

export const isTradeIdentifier = (value: unknown): value is string =>
    typeof value === 'string' &&
    value.length === 36 &&
    value !== '00000000-0000-0000-0000-000000000000' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
