/*
 * The DOM event names the room-object logic layer reacts to.
 *
 * Renderer-specific vocabulary (CONTRIBUTION.md, Architecture: "A renderer-specific
 * contract stays in the renderer even when the client consumes it"). Distinct from
 * RoomPointerKind in PointerEvents.ts: that is the typed pointer stream the stage
 * publishes to hosts, this is the raw DOM name each object logic switches on.
 */
export const MouseEventType = {
    MOUSE_CLICK: 'click',
    DOUBLE_CLICK: 'double_click',
    MOUSE_MOVE: 'mousemove',
    MOUSE_DOWN: 'mousedown',
    MOUSE_UP: 'mouseup',
    ROLL_OVER: 'mouseover',
    ROLL_OUT: 'mouseout',
    RIGHT_CLICK: 'contextmenu',
} as const;

export type MouseEventTypeValue = (typeof MouseEventType)[keyof typeof MouseEventType];
