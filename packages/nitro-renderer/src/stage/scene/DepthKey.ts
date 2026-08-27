// Exact port of the RoomSpriteCanvas depth packing; golden-tested bit-identical.
// Larger key = deeper (drawn first); the RenderLayer sorts on zIndex = -key.

// renderObject: `if (x > 0) z += x*1.2e-7 else z += -x*1.2e-7` on the projected screen pos
export const objectDepthKey = (screenZ: number, screenX: number): number =>
    (screenX > 0) ? (screenZ + (screenX * 1.2e-7)) : (screenZ + (-screenX * 1.2e-7));

// per-sprite: `z + sprite.relativeDepth + 3.7e-11 * count`; order is a per-frame counter
export const spriteDepthKey = (objectKey: number, relativeDepth: number, order: number): number =>
    objectKey + relativeDepth + (3.7e-11 * order);
