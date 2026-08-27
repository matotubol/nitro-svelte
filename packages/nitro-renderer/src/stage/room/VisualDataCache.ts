import type { IAssetData, IObjectVisualizationData } from '@nitrodevco/nitro-api';

import { resolveVisualization } from './RoomFactoryRegistry';

// Per-RoomStage visualization-data cache keyed by asset name. Replaces the legacy
// factory's global-forever map: dies with the room, never shared across stages.
export class VisualDataCache {
    private _datas = new Map<string, IObjectVisualizationData>();

    public get(assetName: string, visualizationType: string | undefined, asset: IAssetData | undefined): IObjectVisualizationData | undefined {
        const existing = this._datas.get(assetName);

        if (existing) return existing;

        const entry = resolveVisualization(visualizationType);
        const data = new entry.data();

        if (!data.initialize(asset)) {
            data.dispose();

            return undefined;
        }

        this._datas.set(assetName, data);

        return data;
    }

    public dispose(): void {
        for (const data of this._datas.values()) data.dispose();

        this._datas.clear();
    }
}
