import type { SnapshotImage, SnapshotRequest } from '@nitrodevco/nitro-renderer';
import { GetNitroStage } from '@nitrodevco/nitro-renderer';
/** Resolve the current stage for each request; GPU restarts replace its renderer. */
export const renderFurnitureSnapshot = (
    request: SnapshotRequest,
): Promise<SnapshotImage | undefined> =>
    GetNitroStage().snapshots.renderObjectImageUrl(request);
