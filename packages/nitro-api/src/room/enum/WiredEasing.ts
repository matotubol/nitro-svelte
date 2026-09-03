/** How a slid subject travels between its source and its target; the curve itself is the client's. */
export enum WiredEasing {
    Linear = 0,
    Smooth = 1,
    /** One overshoot past the target and back. */
    Bounce = 2,
}
