import type { IRoomEventHandler, IRoomObjectController, IVector3D } from '@nitrodevco/nitro-api';
import { Vector3d } from '@nitrodevco/nitro-api';

export type RecordedCall = { kind: string; args: unknown[] };

// minimal IRoomObjectController stand-in recording every observable side effect
// the logic layer produces, in call order
export class FakeRoomObject {
    public readonly id = 7;
    public readonly instanceId = 7;
    public readonly type = 'fake_type';
    public calls: RecordedCall[] = [];
    public location = new Vector3d();
    public direction = new Vector3d();
    public modelValues = new Map<string, unknown>();
    public state = 0;
    public logic: unknown = null;

    public readonly model = {
        setValue: (key: string, value: unknown): void => {
            this.calls.push({ kind: 'model.setValue', args: [key, value] });
            this.modelValues.set(key, value);
        },
        getValue: (key: string): unknown => this.modelValues.get(key),
    };

    public setLogic(logic: unknown): void {
        this.logic = logic;
    }

    public getLocation(): IVector3D {
        return this.location;
    }

    public getDirection(): IVector3D {
        return this.direction;
    }

    public setLocation(vector: IVector3D): void {
        // record a copy: MovingObjectLogic passes a reused temp vector
        this.calls.push({ kind: 'setLocation', args: [new Vector3d(vector.x, vector.y, vector.z)] });
        this.location = new Vector3d(vector.x, vector.y, vector.z);
    }

    public setDirection(vector: IVector3D): void {
        this.calls.push({ kind: 'setDirection', args: [new Vector3d(vector.x, vector.y, vector.z)] });
        this.direction = new Vector3d(vector.x, vector.y, vector.z);
    }

    public setState(state: number, flags?: number): void {
        this.calls.push({ kind: 'setState', args: [state, flags] });
        this.state = state;
    }

    public getState(_index: number): number {
        return this.state;
    }

    public kinds(): string[] {
        return this.calls.map(call => call.kind);
    }

    public asController(): IRoomObjectController {
        return this as unknown as IRoomObjectController;
    }
}

export const makeFakeEventHandler = () => {
    const dispatched: unknown[] = [];
    const events: unknown[] = [];

    const handler = {
        handleRoomObjectEvent: (event: unknown) => {
            events.push(event);
        },
        handleRoomCanvasMouseEvent: () => undefined,
        setRoomObjectEventHandler: () => undefined,
        setRoomCanvasMouseHandler: () => undefined,
        eventDispatcher: {
            dispatchEvent: (event: unknown) => {
                dispatched.push(event);

                return true;
            },
            addEventListener: () => () => undefined,
            removeEventListener: () => undefined,
        },
    } as unknown as IRoomEventHandler;

    return { handler, dispatched, events };
};
