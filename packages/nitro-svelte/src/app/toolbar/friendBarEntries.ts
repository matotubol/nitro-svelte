// HabboFriendBarView.populate compares the rendered tabs with the online
// friends plus the placeholders it could actually fit.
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
        paging: count < friendCount,
        previous: start > 0,
        next: start + count < friendCount,
    };
}
