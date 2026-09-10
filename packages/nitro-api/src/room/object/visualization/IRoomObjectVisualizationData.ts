import type { IAssetData } from '../../../asset/IAssetData';

export interface IObjectVisualizationData {
    initialize(asset: IAssetData | undefined): boolean;
    dispose(): void;
}
