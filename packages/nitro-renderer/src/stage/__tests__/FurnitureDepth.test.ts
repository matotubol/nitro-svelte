import {RoomGeometryScaleType } from '@nitrodevco/nitro-api';
import { Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import { GraphicAsset } from '../../assets/GraphicAsset';
import { FurnitureVisualization } from '../../room/object/visualization/furniture/FurnitureVisualization';
import { FurnitureVisualizationData } from '../../room/object/visualization/furniture/FurnitureVisualizationData';

class DepthVisualization extends FurnitureVisualization {
    public paint(scale: RoomGeometryScaleType, direction: number): void {
        this.setDirection(direction);
        this.resetLayers(scale, direction);
        if (this.totalSprites !== this._layerCount) this.createSprites(this._layerCount);
        for (let layer = 0; layer < this.totalSprites; layer++)
            this.updateSprite(scale, layer);
    }

    public override getAsset(name: string) {
        return GraphicAsset.createAsset(name, '', Texture.WHITE, 0, 0);
    }
}

describe('AS3 furniture layer depth', () => {
    it('converts authored Z, inherits direction defaults, and invalidates depth on rotation/scale changes', () => {
        const data = new FurnitureVisualizationData();
        expect(
            data.initialize({
                name: 'depth_test',
                type: 'furniture_static',
                visualizations: [32, 64].map(size => ({
                    size,
                    angle: 45,
                    layerCount: 2,
                    layers: [
                        { id: 0, z: 100 },
                        { id: 1, z: -200 },
                    ],
                    directions: [
                        { id: 0 },
                        { id: 2, layers: [{ id: 0, z: size === 64 ? 500 : 250 }] },
                    ],
                })),
            }),
        ).toBe(true);
        const visualization = new DepthVisualization();
        expect(visualization.initialize(data)).toBe(true);

        try {
            for (const [scale, direction, authoredZ] of [
                [64, 0, 100],
                [64, 2, 500],
                [32, 2, 250],
                [64, 0, 100],
            ]) {
                visualization.paint(scale, direction);
                // AS3 SizeData divides authored Z by -1000; FurnitureVisualization
                // subtracts the layer tie-break, then applies Z_MULTIPLIER.
                expect(visualization.getSprite(0)?.relativeDepth).toBe(
                    (-authoredZ / 1000) * Math.sqrt(0.5),
                );
                expect(visualization.getSprite(1)?.relativeDepth).toBe(
                    (0.2 - 0.001) * Math.sqrt(0.5),
                );
                expect(visualization.getSprite(2)?.relativeDepth).toBe(Math.sqrt(0.5));
                expect(visualization.getSprite(2)?.alpha).toBe(48);
            }
        } finally {
            visualization.dispose();
            data.dispose();
        }
    });
});
