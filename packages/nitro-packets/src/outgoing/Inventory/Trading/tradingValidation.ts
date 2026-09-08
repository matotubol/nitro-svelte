export const tradingItemId = (value: number): number => {
    // Wall inventory IDs may be negative. Preserve the sign on the wire.
    if (
        !Number.isInteger(value) ||
        value === 0 ||
        value < -0x80000000 ||
        value > 0x7fffffff
    )
        throw new RangeError('Trading item ID must be a nonzero signed int32');
    return value;
};
