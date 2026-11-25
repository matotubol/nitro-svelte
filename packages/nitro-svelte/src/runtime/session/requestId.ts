export const createRequestId = (): string => {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    // randomUUID requires HTTPS. The per-tab web client also supports local HTTP hotels.
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const bits = new DataView(bytes.buffer);
    bits.setUint8(6, (bits.getUint8(6) & 0x0f) | 0x40);
    bits.setUint8(8, (bits.getUint8(8) & 0x3f) | 0x80);
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [
        hex.slice(0, 8),
        hex.slice(8, 12),
        hex.slice(12, 16),
        hex.slice(16, 20),
        hex.slice(20),
    ].join('-');
};
