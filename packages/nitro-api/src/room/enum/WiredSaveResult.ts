/** What a wired program save came to; everything but Saved means the room was not touched. */
export enum WiredSaveResult {
    Saved = 0,
    InvalidDocument = 1,
    InvalidName = 2,
    /** The compiler refused it; the refusals travel with the result. */
    Refused = 3,
    /** Somebody else saved since the version being replaced was read. */
    VersionMismatch = 4,
    NotFound = 5,
    AlreadyExists = 6,
    TooLarge = 7,
    TooManyPrograms = 8,
    /** Another save landed too recently; waiting and saving once more is the whole fix. */
    TooSoon = 9,
    Denied = 10,
}
