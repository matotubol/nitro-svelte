import { Vector3D } from './Vector3D';

// shared per-angle sin/cos so repeated orderings reuse the exact same doubles
const ROTATIONS = new Map<number, { sin: number; cos: number }>();

const rotation = (angle: number): { sin: number; cos: number } => {
    let existing = ROTATIONS.get(angle);

    if (!existing) {
        const radians = ((angle * Math.PI) / 180);

        existing = { sin: Math.sin(radians), cos: Math.cos(radians) };

        ROTATIONS.set(angle, existing);
    }

    return existing;
};

export class Node3D {
    private readonly _location: Vector3D;
    private readonly _needsTransformation: boolean;

    constructor(x: number, y: number, z: number) {
        this._location = new Vector3D(x, y, z);
        this._needsTransformation = (x !== 0 || y !== 0 || z !== 0);
    }

    // z after rotating `angle` degrees around Y — same float ops and order as the old
    // Matrix4x4.getYRotationMatrix + vectorMultiplication z row, without the mutation.
    // legacy quirk: nodes at the origin never transformed (stale zero vector), so they
    // rotate to z = 0 regardless of angle — preserved by the _needsTransformation gate.
    protected rotatedZ(angle: number): number {
        if (!this._needsTransformation) return 0;

        const { sin, cos } = rotation(angle);
        const location = this._location;

        return (((location.x * sin) + (location.y * 0)) + (location.z * cos));
    }

    public get location(): Vector3D {
        return this._location;
    }
}
