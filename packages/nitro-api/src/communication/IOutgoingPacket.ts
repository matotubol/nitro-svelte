export interface IOutgoingPacket<T extends object> {
    /** The wire values in order; an ArrayBuffer goes out as its raw bytes, behind whatever count the composer put before it. */
    compose(): (number | string | boolean | ArrayBuffer)[];
}
