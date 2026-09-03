/** The kind half of a durable wired identity; player and furniture ids collide numerically, so the pair is the key. */
export enum WiredSubjectKind {
    None = 0,
    Player = 1,
    Furni = 2,
    Pet = 3,
    Bot = 4,
}
