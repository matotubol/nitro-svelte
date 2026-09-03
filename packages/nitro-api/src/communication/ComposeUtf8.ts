const ENCODER = new TextEncoder();

/** Text as the two wire values a server reads back with an int count and that many UTF-8 bytes: spread it into a composer's array where a string would be held to a short. */
export const ComposeUtf8 = (text: string): [number, ArrayBuffer] => {
    const bytes = ENCODER.encode(text);

    // the view's own bytes alone: the writer takes a whole buffer, not a window on one
    return [bytes.byteLength, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)];
}
