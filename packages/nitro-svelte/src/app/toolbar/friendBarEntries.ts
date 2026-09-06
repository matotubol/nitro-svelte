// Data policy from HabboFriendBarView.populate. CSS supplies the number of slots.
export function friendBarEntries(
    slots: number,
    friendCount: number,
    requestedStart = 0,
) {
    const visible = Math.min(slots, friendCount + 1);
    const start = Math.max(0, Math.min(requestedStart, friendCount + 1 - visible));
    const count = Math.min(slots, Math.max(0, friendCount - start));
    const placeholders =
        count >= slots ? 0 : Math.min(slots - count, Math.max(1, 3 - count));
    return {
        start,
        count,
        placeholders,
        slots,
        paging: slots > 0 && count < friendCount,
        previous: start > 0,
        next: start + count < friendCount,
    };
}
