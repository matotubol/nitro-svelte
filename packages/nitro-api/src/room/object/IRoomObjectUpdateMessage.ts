import type { IVector3D } from '../../utils/IVector3D';

export interface IRoomObjectUpdateMessage {
    readonly location: IVector3D | undefined;
    readonly direction: IVector3D | undefined;
}
