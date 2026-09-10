import type { IEventDispatcher } from '../events/IEventDispatcher';
import type { IRoomObjectEvent } from '../events/IRoomObjectEvent';

import type { IRoomSpriteMouseEvent } from './IRoomSpriteMouseEvent';
import type { IRoomObject } from './object';

export interface IRoomEventHandler {
    handleRoomObjectEvent(event: IRoomObjectEvent): void;
    handleRoomCanvasMouseEvent(event: IRoomSpriteMouseEvent, object: IRoomObject): void;
    setRoomObjectEventHandler(
        handler: ((event: IRoomObjectEvent) => void) | undefined,
    ): void;
    setRoomCanvasMouseHandler(
        handler:
            ((event: IRoomSpriteMouseEvent, object: IRoomObject) => void) | undefined,
    ): void;
    readonly eventDispatcher: IEventDispatcher;
}
