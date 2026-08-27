import type { AvatarRasterHost } from './AvatarRasterHost';
import { DirectAvatarRasterHost } from './DirectAvatarRasterHost';

let host: AvatarRasterHost | null = null;

// stage boot swaps in the GpuService-backed host; anything created before keeps its own
export const SetAvatarRasterHost = (next: AvatarRasterHost | null): void => {
    host = next;
};

export const GetAvatarRasterHost = (): AvatarRasterHost => (host ??= new DirectAvatarRasterHost());
