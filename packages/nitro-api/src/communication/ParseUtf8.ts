import { IMessageDataWrapper } from "./IMessageDataWrapper";

/** Text sent as UTF-8 behind an int count — the shape a document too large for a string's short prefix travels in; a zero count is the empty string. */
export const ParseUtf8 = (wrapper: IMessageDataWrapper): string => {
    const count = wrapper.readInt();

    if (count <= 0) return '';

    return wrapper.readBytes(count)?.toString('utf8') ?? '';
}
