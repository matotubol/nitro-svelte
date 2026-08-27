export type IsoVec3 = { x: number; y: number; z: number };
export type IsoVec2 = { x: number; y: number };

// row of the world→view basis matrix
type BasisRow = { x: number; y: number; z: number };
type Basis = { x: BasisRow; y: BasisRow; z: BasisRow };

const SCENE_DIRECTION: IsoVec3 = { x: -135, y: 30, z: 0 };
const SCENE_LOCATION: IsoVec3 = { x: 11, y: 11, z: 5 };
const SCENE_DEPTH: IsoVec3 = { x: -135, y: 0.5, z: 0 };
const RASTER_DIRECTION: IsoVec3 = { x: 45, y: 30, z: 0 };
const RASTER_LOCATION: IsoVec3 = { x: -10, y: 0, z: 0 };

// legacy radian conversion order (deg/180)*PI, NOT deg*(PI/180) — low bits differ
const degToRad = (deg: number): number => (deg / 180) * Math.PI;

// rowwise (a*ka) + (b*kb): the in-plane rotation used by the roll step
const mixRows = (a: BasisRow, ka: number, b: BasisRow, kb: number): BasisRow => ({
    x: (a.x * ka) + (b.x * kb),
    y: (a.y * ka) + (b.y * kb),
    z: (a.z * ka) + (b.z * kb),
});

const rowLength = (row: BasisRow): number => Math.sqrt((row.x * row.x) + (row.y * row.y) + (row.z * row.z));

// v·row, component multiplies then left-associated adds (legacy op order)
const rowDot = (row: BasisRow, x: number, y: number, z: number): number => (x * row.x) + (y * row.y) + (z * row.z);

// World→screen affine projection: translate by -location, scale per axis, project
// onto precomputed basis rows. All per-component arithmetic keeps the exact legacy
// RoomGeometry evaluation order — outputs are bit-identical to the golden fixtures.
export class IsoProjection {
    public static readonly HORIZONTAL_ANGLE_DEFAULT = 45;
    public static readonly VERTICAL_ANGLE_DEFAULT = 30;

    // shared, displacement-free raster projections (RoomPlane.PLANE_GEOMETRY equivalent)
    private static _rasterByScale = new Map<number, IsoProjection>();

    private _scale: number;
    private _internalScale: number;
    // view basis rows: screen X, screen Y (negated on output), view direction axis
    private _xRow: BasisRow = { x: 0, y: 0, z: 0 };
    private _yRow: BasisRow = { x: 0, y: 0, z: 0 };
    private _zRow: BasisRow = { x: 0, y: 0, z: 0 };
    // depth-sort axis; the scene uses a distinct depth rotation from its direction
    private _depthRow: BasisRow = { x: 0, y: 0, z: 0 };
    private _xLen = 0;
    private _yLen = 0;
    private _zLen = 0;
    private _depthLen = 0;
    private _locX: number;
    private _locY: number;
    private _locZ: number;
    private _xScale = 1;
    private _yScale = 1;
    private _zScale = 1;
    private _zScaleInternal = Math.sqrt(1 / 2) / Math.sqrt(3 / 4);
    private _clipNear = -500;
    private _clipFar = 500;
    // key packs rounded tile coords; value is [dx, dy, dz]
    private _displacements = new Map<number, [number, number, number]>();
    private _scratch: IsoVec3 = { x: 0, y: 0, z: 0 };

    constructor(scale: number, direction: IsoVec3, location: IsoVec3, depth?: IsoVec3) {
        if (scale <= 1) scale = 1;

        this._scale = scale;
        this._internalScale = scale * Math.sqrt(0.5);
        this._locX = location.x / this._xScale;
        this._locY = location.y / this._yScale;
        this._locZ = location.z / this._zScale;

        this.setDirection(direction);
        this.setDepthVector(depth ?? direction);
    }

    public static rasterProjection(scale: number): IsoProjection {
        let projection = IsoProjection._rasterByScale.get(scale);

        if (!projection) {
            projection = new IsoProjection(scale, RASTER_DIRECTION, RASTER_LOCATION);

            // legacy RoomGeometry's constructor runs z_scale = 1 through the setter,
            // baking in the sqrt(.5)/sqrt(.75) factor: rasters see 32px per z unit,
            // walls raster 1:1 with their screen quads, and bitmap masks (door and
            // window holes) land at their authored pixel size
            projection.zScale = 1;

            IsoProjection._rasterByScale.set(scale, projection);
        }

        return projection;
    }

    // matches the live RoomSpriteCanvas geometry incl. zScale = RoomZScale(1) * internal
    public static createSceneProjection(scale: number): IsoProjection {
        const projection = new IsoProjection(scale, SCENE_DIRECTION, SCENE_LOCATION, SCENE_DEPTH);

        projection.zScale = 1;

        return projection;
    }

    public get scale(): number {
        return this._scale;
    }

    // legacy setter: _loc is NOT re-divided when zScale changes after construction
    public set zScale(value: number) {
        this._zScale = value * this._zScaleInternal;
    }

    private setDirection(direction: IsoVec3): void {
        const basis = IsoProjection.buildBasis(direction.x, direction.y, direction.z);

        this._xRow = basis.x;
        this._yRow = basis.y;
        this._zRow = basis.z;
        this._xLen = rowLength(basis.x);
        this._yLen = rowLength(basis.y);
        this._zLen = rowLength(basis.z);
    }

    private setDepthVector(rotation: IsoVec3): void {
        this._depthRow = IsoProjection.buildBasis(rotation.x, rotation.y, rotation.z).z;
        this._depthLen = rowLength(this._depthRow);
    }

    // The ONE Euler basis builder: yaw about world Z (rotX), pitch folding Z toward
    // the yawed X (rotY), roll in the screen plane (rotZ). Closed forms verified
    // bit-identical to the legacy vector-helper chain against the golden fixtures.
    private static buildBasis(rotX: number, rotY: number, rotZ: number): Basis {
        const cosX = Math.cos(degToRad(rotX));
        const sinX = Math.sin(degToRad(rotX));
        const cosY = Math.cos(degToRad(rotY));
        const sinY = Math.sin(degToRad(rotY));

        const xRow: BasisRow = { x: -sinX, y: cosX, z: 0 };
        const yRow: BasisRow = { x: cosX * sinY, y: sinX * sinY, z: cosY };
        const zRow: BasisRow = { x: cosX * cosY, y: sinX * cosY, z: -sinY };

        const rotZRad = degToRad(rotZ);

        if (rotZRad !== 0) {
            const cosZ = Math.cos(rotZRad);
            const sinZ = Math.sin(rotZRad);

            return {
                x: mixRows(xRow, cosZ, yRow, sinZ),
                y: mixRows(xRow, -sinZ, yRow, cosZ),
                z: zRow,
            };
        }

        return { x: xRow, y: yRow, z: zRow };
    }

    private static displacementKey(x: number, y: number, z: number): number {
        // rounded coords fit comfortably in +-2^20 per axis
        return ((Math.trunc(Math.round(x)) * 0x100000) + Math.trunc(Math.round(y))) * 0x100000 + Math.trunc(Math.round(z));
    }

    public setDisplacement(x: number, y: number, z: number, dx: number, dy: number, dz: number): void {
        this._displacements.set(IsoProjection.displacementKey(x, y, z), [dx, dy, dz]);
    }

    public clearDisplacements(): void {
        this._displacements.clear();
    }

    public getScreenPosition(x: number, y: number, z: number, out: IsoVec3): IsoVec3 {
        // world → camera-relative, per-axis scale
        let rx = (x - this._locX) * this._xScale;
        let ry = (y - this._locY) * this._yScale;
        let rz = (z - this._locZ) * this._zScale;

        // depth = scalar projection onto the depth axis, clipped in view units
        let depthDist = (this._depthLen > 0) ? (rowDot(this._depthRow, rx, ry, rz) / this._depthLen) : -1;

        if ((depthDist < this._clipNear) || (depthDist > this._clipFar)) {
            out.x = 0; out.y = 0; out.z = 0;

            return out;
        }

        // screen plane = scalar projections onto the X/Y rows, then pixel scaling
        const screenX = ((this._xLen > 0) ? (rowDot(this._xRow, rx, ry, rz) / this._xLen) : -1) * this._internalScale;
        const screenY = ((this._yLen > 0) ? -(rowDot(this._yRow, rx, ry, rz) / this._yLen) : 1) * this._internalScale;

        // door depth push: displaced tiles re-derive depth only, screen stays put
        const displacement = this._displacements.get(IsoProjection.displacementKey(x, y, z));

        if (displacement) {
            rx = ((x - this._locX) + displacement[0]) * this._xScale;
            ry = ((y - this._locY) + displacement[1]) * this._yScale;
            rz = ((z - this._locZ) + displacement[2]) * this._zScale;

            depthDist = (this._depthLen > 0) ? (rowDot(this._depthRow, rx, ry, rz) / this._depthLen) : -1;
        }

        out.x = screenX;
        out.y = screenY;
        out.z = depthDist;

        return out;
    }

    public getScreenPoint(x: number, y: number, z: number, out: IsoVec2): IsoVec2 {
        this.getScreenPosition(x, y, z, this._scratch);

        out.x = this._scratch.x;
        out.y = this._scratch.y;

        return out;
    }

    // raw basis application (no translation/negation/pixel scale): view-space direction
    public getCoordinatePosition(x: number, y: number, z: number, out: IsoVec3): IsoVec3 {
        out.x = (this._xLen > 0) ? (rowDot(this._xRow, x, y, z) / this._xLen) : -1;
        out.y = (this._yLen > 0) ? (rowDot(this._yRow, x, y, z) / this._yLen) : -1;
        out.z = (this._zLen > 0) ? (rowDot(this._zRow, x, y, z) / this._zLen) : -1;

        return out;
    }

    // ray-cast a screen point along the view direction onto the plane spanned by
    // axis1/axis2 at origin; returns axis distances (NaN propagates like legacy, no null)
    public getPlanePosition(screenX: number, screenY: number, origin: IsoVec3, axis1: IsoVec3, axis2: IsoVec3, out: IsoVec2): IsoVec2 {
        // screen px → view units (screen Y un-flips)
        const sx = screenX / this._internalScale;
        const sy = -screenY / this._internalScale;

        // unproject: camera point = scaled location + X/Y basis columns · view coords
        const cx = (this._locX * this._xScale) + (this._xRow.x * sx) + (this._yRow.x * sy);
        const cy = (this._locY * this._yScale) + (this._xRow.y * sx) + (this._yRow.y * sy);
        const cz = (this._locZ * this._zScale) + (this._xRow.z * sx) + (this._yRow.z * sy);

        // plane geometry in the same per-axis-scaled space
        const ox = origin.x * this._xScale;
        const oy = origin.y * this._yScale;
        const oz = origin.z * this._zScale;
        const a1x = axis1.x * this._xScale;
        const a1y = axis1.y * this._yScale;
        const a1z = axis1.z * this._zScale;
        const a2x = axis2.x * this._xScale;
        const a2y = axis2.y * this._yScale;
        const a2z = axis2.z * this._zScale;

        // plane normal = axis1 × axis2
        const nx = (a1y * a2z) - (a1z * a2y);
        const ny = (a1z * a2x) - (a1x * a2z);
        const nz = (a1x * a2y) - (a1y * a2x);

        // ray-plane parameter along the view direction axis;
        // legacy divides without a parallel-ray guard, NaN/Infinity flows through
        const t = -(((nx * (cx - ox)) + (ny * (cy - oy)) + (nz * (cz - oz))) / ((this._zRow.x * nx) + (this._zRow.y * ny) + (this._zRow.z * nz)));

        // hit point relative to the plane origin
        const dx = (cx + (this._zRow.x * t)) - ox;
        const dy = (cy + (this._zRow.y * t)) - oy;
        const dz = (cz + (this._zRow.z * t)) - oz;

        const axis1Len = Math.sqrt((axis1.x * axis1.x) + (axis1.y * axis1.y) + (axis1.z * axis1.z));
        const axis2Len = Math.sqrt((axis2.x * axis2.x) + (axis2.y * axis2.y) + (axis2.z * axis2.z));
        const a1Len = Math.sqrt((a1x * a1x) + (a1y * a1y) + (a1z * a1z));
        const a2Len = Math.sqrt((a2x * a2x) + (a2y * a2y) + (a2z * a2z));

        // decompose onto the unscaled axes; legacy op order kept:
        // scalarProjection / scaledLen * len
        out.x = ((((dx * axis1.x) + (dy * axis1.y) + (dz * axis1.z)) / axis1Len) / a1Len) * axis1Len;
        out.y = ((((dx * axis2.x) + (dy * axis2.y) + (dz * axis2.z)) / axis2Len) / a2Len) * axis2Len;

        return out;
    }

    // cosAngle(directionAxis, v) for plane visibility culling; vLen passed in (planes cache it)
    public cosAngleWithDirectionAxis(x: number, y: number, z: number, vLen: number): number {
        const totalLength = this._zLen * vLen;

        if (!totalLength) return 0;

        return rowDot(this._zRow, x, y, z) / totalLength;
    }
}
