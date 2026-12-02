import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';

export function readPacketList<T>(
    wrapper: IMessageDataWrapper,
    readRow: (wrapper: IMessageDataWrapper) => T,
): T[] {
    const count = wrapper.readInt();
    if (count < 0) throw new RangeError('Negative packet list length');
    const rows: T[] = [];
    for (let i = 0; i < count; i++) {
        if (!wrapper.bytesAvailable) throw new RangeError('Truncated packet list');
        rows.push(readRow(wrapper));
    }
    return rows;
}
