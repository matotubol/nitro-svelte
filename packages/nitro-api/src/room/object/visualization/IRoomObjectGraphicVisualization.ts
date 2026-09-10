import type { IGraphicAssetCollection } from '../../../asset/IGraphicAssetCollection';

import type { IRoomObjectVisualization } from './IRoomObjectVisualization';

export interface IRoomObjectGraphicVisualization extends IRoomObjectVisualization {
    asset: IGraphicAssetCollection | undefined;
}
