import { IBinaryReader } from './IBinaryReader';

/*
 * One decoder per encoding for the whole process: readString runs thousands of
 * times during a room-entry burst, and the old implementation constructed a
 * TextDecoder for every one of them.
 */
const DECODERS = new Map<string, TextDecoder>();

const decoderFor = (encoding?: string): TextDecoder => {
    const label = encoding ?? 'utf-8';
    let decoder = DECODERS.get(label);

    if (!decoder) {
        decoder = new TextDecoder(label);
        DECODERS.set(label, decoder);
    }

    return decoder;
};

/*
 * A cursor over a window of an ArrayBuffer. readBytes hands out a sub-window
 * over the SAME buffer instead of slicing a copy — safe because wire buffers
 * are never mutated after creation, and packet wrappers do not outlive their
 * dispatch. A length that overruns the window now throws at readBytes (the
 * DataView constructor's bounds check) instead of silently truncating; the
 * socket catches it per packet, which turns garbage into one dropped packet
 * rather than a quietly wrong parse.
 */
export class BinaryReader implements IBinaryReader {
    private _position: number;
    private readonly _dataView: DataView;

    constructor(buffer: ArrayBuffer, byteOffset: number = 0, byteLength?: number) {
        this._position = 0;
        this._dataView = new DataView(
            buffer,
            byteOffset,
            byteLength ?? buffer.byteLength - byteOffset,
        );
    }

    public readBytes(length: number): IBinaryReader {
        const view = this._dataView;
        const window = new BinaryReader(
            view.buffer as ArrayBuffer,
            view.byteOffset + this._position,
            length,
        );

        this._position += length;

        return window;
    }

    public readByte(): number {
        const byte = this._dataView.getInt8(this._position);

        this._position++;

        return byte;
    }

    public readShort(): number {
        const short = this._dataView.getInt16(this._position);

        this._position += 2;

        return short;
    }

    public readInt(): number {
        const int = this._dataView.getInt32(this._position);

        this._position += 4;

        return int;
    }

    /** A signed 64-bit wire value as a JS number; counters past 2^53 lose their low bits, which is the only shape the server sends this way. */
    public readLong(): number {
        const long = this._dataView.getBigInt64(this._position);

        this._position += 8;

        return Number(long);
    }

    public readFloat(): number {
        const float = this._dataView.getFloat32(this._position);

        this._position += 4;

        return float;
    }

    public readDouble(): number {
        const double = this._dataView.getFloat64(this._position);

        this._position += 8;

        return double;
    }

    public remaining(): number {
        return this._dataView.byteLength - this._position;
    }

    public toString(encoding?: string): string {
        const view = this._dataView;

        return decoderFor(encoding).decode(
            new Uint8Array(view.buffer, view.byteOffset, view.byteLength),
        );
    }

    public toArrayBuffer(): ArrayBuffer {
        const view = this._dataView;

        // A copy on purpose: the caller gets this window's bytes alone, never a
        // handle on the whole wire buffer behind it.
        return view.buffer.slice(
            view.byteOffset,
            view.byteOffset + view.byteLength,
        ) as ArrayBuffer;
    }
}
