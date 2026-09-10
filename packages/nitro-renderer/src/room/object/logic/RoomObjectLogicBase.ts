import type {
    INitroEvent,
    IRoomEventHandler,
    IRoomGeometry,
    IRoomObjectController,
    IRoomObjectEvent,
    IRoomObjectEventHandler,
    IRoomObjectUpdateMessage,
    IRoomSpriteMouseEvent,
} from '@nitrodevco/nitro-api';

import { registerMessageStage, runMessagePipeline } from './UpdateMessageDispatch';

export class RoomObjectLogicBase implements IRoomObjectEventHandler {
    private _eventHandler: IRoomEventHandler;
    private _events: (() => void)[] = [];
    private _object: IRoomObjectController;
    private _time: number = 0;

    public initialize(_data: unknown): void {
        return;
    }

    // dispose subsumes tearDown: logic replacement (RoomObject.setLogic) reaches only
    // dispose, and a listener surviving its logic pins the closure in the room
    // dispatcher for the room's whole life
    public dispose(): void {
        this.tearDown();

        this._object = null!;
    }

    public tearDown(): void {
        for (const disposable of this._events) disposable();

        this._events = [];

        return;
    }

    public getEventTypes(): string[] {
        return [];
    }

    public update(time: number): void {
        this._time = time;

        return;
    }

    // entry point for every logic class: subclass overrides run their own checks,
    // then their super call lands here and the registered stage chain executes
    public processUpdateMessage(message: IRoomObjectUpdateMessage): void {
        runMessagePipeline(this, message);
    }

    static {
        // root stage: apply the generic location/direction carried by any message
        registerMessageStage(RoomObjectLogicBase, (logic, message) => {
            if (!message) return;

            if (message.location) logic._object.setLocation(message.location);
            if (message.direction) logic._object.setDirection(message.direction);
        });
    }

    public mouseEvent(_event: IRoomSpriteMouseEvent, _geometry: IRoomGeometry): void {
        return;
    }

    public useObject(): void {
        return;
    }

    public setObject(object: IRoomObjectController): void {
        if (this._object === object) return;

        if (this._object) {
            this._object.setLogic(null!);
        }

        if (!object) {
            this.dispose();

            this._object = null!;

            return;
        }

        this._object = object;
        this._object.setLogic(this);
    }

    protected addEventListener<T extends INitroEvent>(
        type: string,
        cb: (event: T) => void,
    ) {
        const disposable = this.eventHandler?.eventDispatcher.addEventListener(
            type,
            cb,
        );

        if (disposable) this._events.push(disposable);
    }

    protected handleRoomObjectEvent(event: IRoomObjectEvent): void {
        if (!event) return;

        void this._eventHandler?.handleRoomObjectEvent(event);
    }

    public get object(): IRoomObjectController {
        return this._object;
    }

    public get eventHandler(): IRoomEventHandler {
        return this._eventHandler;
    }

    public set eventHandler(handler: IRoomEventHandler) {
        this._eventHandler = handler;
    }

    public get widget(): string | undefined {
        return undefined;
    }

    public get contextMenu(): string | undefined {
        return undefined;
    }

    public get time(): number {
        return this._time;
    }

    protected mergeTypes(set: string[], set2: string[]): string[] {
        const types = set.concat();

        for (const type of set2) {
            if (!type || types.indexOf(type) >= 0) continue;

            types.push(type);
        }

        return types;
    }
}
