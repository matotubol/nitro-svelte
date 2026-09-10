// Typed pointer stream payloads emitted on room.events ('pointer' / 'wheel').
// The renderer resolves what/where; the host keeps ALL policy.

export type RoomPointerKind = 'move' | 'down' | 'up' | 'click' | 'double-click';

export type RoomPointerModifiers = { alt: boolean; ctrl: boolean; shift: boolean };

// top-most hit under the pointer; category is RoomObjectCategoryEnum
export type RoomPointerObject = {
    id: number;
    category: number;
    type: string;
    tag: string;
};

export type RoomPointerTile = { x: number; y: number; z: number };

export type RoomPointerWall = {
    location: { x: number; y: number; z: number };
    // distances along the wall's width/height axes + the wall's facing angle
    x: number;
    y: number;
    direction: number;
};

export type RoomPointerEvent = {
    kind: RoomPointerKind;
    roomId: number;
    object: RoomPointerObject | null;
    // filled when the top hit is a floor plane
    tile: RoomPointerTile | null;
    // filled when the top hit is a wall/landscape plane
    wall: RoomPointerWall | null;
    // canvas-space pointer position
    screen: { x: number; y: number };
    modifiers: RoomPointerModifiers;
    button: number;
    eventId: number;
};

export type RoomWheelEvent = {
    deltaY: number;
    screen: { x: number; y: number };
    modifiers: RoomPointerModifiers;
};
