import {
    AvatarGenderType,
    type IAvatarImage,
    type IRoomGeometry,
    type IRoomObjectController,
    RoomGeometryScaleType,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';
import type { RenderTexture } from 'pixi.js';

import { AvatarVisualization } from '../../room/object/visualization/avatar/AvatarVisualization';
import { AvatarVisualizationData } from '../../room/object/visualization/avatar/AvatarVisualizationData';

// shared no-GPU stand-ins for driving an AvatarVisualization through real update
// ticks (used by the swap and addition suites)

export class FakeAvatarImage {
    public disposed = false;
    public placeholder = false;
    public texture: RenderTexture | undefined = undefined;

    public isPlaceholder(): boolean {
        return this.placeholder;
    }

    public getImage(): RenderTexture | undefined {
        return this.texture;
    }

    public dispose(): void {
        this.disposed = true;
    }

    public getSprites(): never[] {
        return [];
    }

    public getDirection(): number {
        return 0;
    }

    public getCanvasOffsets(): number[] {
        return [0, 0, 0];
    }

    public getLayerData(): undefined {
        return undefined;
    }

    public initActionAppends(): void {}

    public appendAction(): boolean {
        return true;
    }

    public endActionAppends(): void {}

    public isAnimating(): boolean {
        return false;
    }

    public updateAnimationByFrames(): void {}

    public resetAnimationFrameCounter(): void {}

    public disposeInactiveActionCache(): void {}

    public setDirectionAngle(): void {}

    public getScale(): string {
        return 'h';
    }

    public forceActionUpdate(): void {}

    public get animationHasResetOnToggle(): boolean {
        return false;
    }
}

export class StubAvatarData extends AvatarVisualizationData {
    public created: FakeAvatarImage[] = [];
    public factory: () => FakeAvatarImage = () => new FakeAvatarImage();

    public override createAvatarImage(): IAvatarImage | undefined {
        const image = this.factory();

        this.created.push(image);

        return image as unknown as IAvatarImage;
    }
}

export const makeAvatarTexture = (): RenderTexture =>
    ({ width: 10, height: 20 }) as unknown as RenderTexture;

const GEOMETRY = {
    scale: RoomGeometryScaleType.ZoomedIn,
    direction: new Vector3d(0, 0, 0),
    updateId: 1,
} as unknown as IRoomGeometry;

export const HARNESS_FIGURE = 'hd-180-1.hr-100-40';

export const makeAvatarHarness = () => {
    const values = new Map<string, unknown>();

    let modelCounter = 1;
    const objectCounter = 1;

    const object = {
        id: 1,
        instanceId: 1,
        type: 'user',
        get updateCounter() {
            return objectCounter;
        },
        model: {
            get updateCounter() {
                return modelCounter;
            },
            getValue: (key: string) => values.get(key),
        },
        getDirection: () => new Vector3d(90, 0, 0),
        getLocation: () => new Vector3d(0, 0, 0),
    };

    values.set(RoomObjectVariableEnum.Figure, HARNESS_FIGURE);
    values.set(RoomObjectVariableEnum.Gender, AvatarGenderType.Male);

    const data = new StubAvatarData();
    const visualization = new AvatarVisualization();

    visualization.object = object as unknown as IRoomObjectController;
    visualization.initialize(data);

    let time = 0;

    return {
        data,
        values,
        visualization,
        bumpModel: () => modelCounter++,
        // one engine tick: the 41ms cadence the room stage drives visualizations at
        tick: () => {
            visualization.update(GEOMETRY, time, true, false);

            time += 41;
        },
        avatarSprite: () => visualization.getSprite(0)!,
    };
};
