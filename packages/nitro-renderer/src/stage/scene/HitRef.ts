import type { Container } from 'pixi.js';

import type { ObjectNode } from './ObjectNode';
import type { PlaneNode } from './PlaneNode';

// back-ref from a depth-layer sprite to its owner; index is the PARSER plane index
export type SpriteHitRef =
    | { kind: 'object'; node: ObjectNode; slot: number }
    | { kind: 'plane'; plane: PlaneNode; index: number };

const HIT_REF = Symbol('stageHitRef');

type Tagged = { [HIT_REF]?: SpriteHitRef };

export const setHitRef = (target: Container, ref: SpriteHitRef): void => {
    (target as unknown as Tagged)[HIT_REF] = ref;
};

export const getHitRef = (target: Container): SpriteHitRef | undefined => {
    return (target as unknown as Tagged)[HIT_REF];
};
