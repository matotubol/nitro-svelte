import { IBinaryWriter } from './IBinaryWriter';

/*
 * Shared across every writeString: constructing a TextEncoder per call was the
 * old implementation's per-field tax on the busiest serialization path.
 */
const TEXT_ENCODER = new TextEncoder();

/*
 * Amortized growable buffer. The old writer reallocated and recopied the whole
 * buffer on every single write — O(n²) per packet, one allocation per field —
 * where this doubles capacity and writes in place. `position` may be moved
 * backwards to overwrite (the length-prefix patch in the socket's encode);
 * `getBuffer()` returns an exact-length copy, so readers never see spare
 * capacity.
 */
export class BinaryWriter implements IBinaryWriter {
    private _buffer: Uint8Array;
    private _view: DataView;
    private _position: number;

    /** The furthest byte ever written; what getBuffer() and toString() expose. */
    private _length: number;

    constructor(initialCapacity: number = 64) {
        this._buffer = new Uint8Array(Math.max(1, initialCapacity));
        this._view = new DataView(this._buffer.buffer);
        this._position = 0;
        this._length = 0;
    }

    public writeByte(byte: number): IBinaryWriter {
        this.ensure(1);
        this._view.setUint8(this._position, byte);
        this.advance(1);

        return this;
    }

    public writeBytes(bytes: ArrayBuffer | number[]): IBinaryWriter {
        const array = Array.isArray(bytes)
            ? Uint8Array.from(bytes)
            : new Uint8Array(bytes);

        this.ensure(array.length);
        this._buffer.set(array, this._position);
        this.advance(array.length);

        return this;
    }

    public writeShort(short: number): IBinaryWriter {
        this.ensure(2);
        this._view.setInt16(this._position, short);
        this.advance(2);

        return this;
    }

    public writeInt(integer: number): IBinaryWriter {
        this.ensure(4);
        this._view.setInt32(this._position, integer);
        this.advance(4);

        return this;
    }

    public writeLong(long: number): IBinaryWriter {
        this.ensure(8);
        this._view.setBigInt64(this._position, BigInt(Math.trunc(long)));
        this.advance(8);

        return this;
    }

    public writeString(string: string, includeLength: boolean = true): IBinaryWriter {
        const array = TEXT_ENCODER.encode(string);

        if (includeLength) this.writeShort(array.length);

        this.ensure(array.length);
        this._buffer.set(array, this._position);
        this.advance(array.length);

        return this;
    }

    public getBuffer(): ArrayBuffer {
        return this._buffer.buffer.slice(0, this._length) as ArrayBuffer;
    }

    public get position(): number {
        return this._position;
    }

    public set position(pos: number) {
        this._position = pos;
    }

    public toString(encoding?: string): string {
        return new TextDecoder(encoding).decode(this._buffer.subarray(0, this._length));
    }

    private ensure(count: number): void {
        const needed = this._position + count;

        if (needed <= this._buffer.length) return;

        let capacity = this._buffer.length * 2;

        while (capacity < needed) capacity *= 2;

        const next = new Uint8Array(capacity);

        next.set(this._buffer.subarray(0, this._length));

        this._buffer = next;
        this._view = new DataView(next.buffer);
    }

    private advance(count: number): void {
        this._position += count;

        if (this._position > this._length) this._length = this._position;
    }
}
