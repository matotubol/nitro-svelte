/** How the room is running one saved program right now. Derived by the server, never stored. */
export enum WiredProgramState {
    Ok = 0,
    /** Enabled, but it no longer compiles against this room. */
    Refused = 1,
    /** Running, but its firings are currently being skipped. */
    BreakerOpen = 2,
    Disabled = 3,
}
