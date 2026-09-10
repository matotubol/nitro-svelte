import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';

/*
 * Reads an identity the server sends as a decimal string.
 *
 * The seven callers used bare `parseInt(wrapper.readString())`: no radix, and no
 * rejection path, so a malformed field became NaN and travelled on as a room-object
 * or account id — CONTRIBUTION.md (Reuse, contracts and packets): "No guessed
 * headers, success responses, protocol fallbacks or silent coercion", and "Account
 * IDs, room object IDs and signed inventory IDs are different identities."
 *
 * Throwing is the loud half: SocketClient.processWrapper already wraps parse() in a
 * try/catch that logs and drops the packet, so a malformed id costs one packet
 * instead of poisoning a stage handle lookup. Well-formed traffic is unaffected.
 */
export const readNumericId = (wrapper: IMessageDataWrapper): number => {
    const raw = wrapper.readString();
    const id = Number.parseInt(raw, 10);

    if (Number.isNaN(id)) throw new Error(`malformed numeric id on the wire: ${raw}`);

    return id;
};
