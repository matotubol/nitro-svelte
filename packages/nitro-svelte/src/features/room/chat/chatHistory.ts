/** HabboFreeFlowChat.getTimeStampNow: arrival time, fixed at insertion. */
export function chatHistoryTimestamp(timestamp: number): string {
    const date = new Date(timestamp);
    return [date.getHours(), date.getMinutes(), date.getSeconds()]
        .map(part => String(part).padStart(2, '0'))
        .join(':');
}
