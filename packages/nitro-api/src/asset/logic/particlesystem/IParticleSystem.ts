import type { RoomGeometryScaleType } from '../../../room/enum/RoomGeometryScaleType';

import type { IParticleSystemEmitter } from './IParticleSystemEmitter';

export interface IParticleSystem {
    size: RoomGeometryScaleType;
    canvasId?: number;
    offsetY?: number;
    blend?: number;
    bgColor?: string;
    emitters?: IParticleSystemEmitter[];
}
