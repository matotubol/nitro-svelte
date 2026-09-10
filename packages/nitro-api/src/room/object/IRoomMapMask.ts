import type { IVector3D } from '../../utils/IVector3D';

export interface IRoomMapMask {
    id: string;
    type: string;
    category: string;
    locations: IVector3D[];
}
