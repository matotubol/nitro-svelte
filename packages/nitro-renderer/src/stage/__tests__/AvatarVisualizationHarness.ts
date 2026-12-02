import {
    AvatarGenderType,
    AvatarScaleType,
    type ExtractedImage,
    type IActiveActionData,
    type IAvatarDataContainer,
    type IAvatarFigureContainer,
    type IAvatarImage,
    type IGraphicAsset,
    type IPartColor,
    type IRoomGeometry,
    type IRoomObjectController,
    RoomGeometryScaleType,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';
import { Texture, TextureSource } from 'pixi.js';

import { AvatarVisualization } from '../../room/object/visualization/avatar/AvatarVisualization';
import { AvatarVisualizationData } from '../../room/object/visualization/avatar/AvatarVisualizationData';

// Shared no-GPU stand-ins for driving an AvatarVisualization through real update
// ticks (used by the swap and addition suites).
//
// These three suites are the design's named regression harness for widening the
// composed-frame surface from `RenderTexture` to `Texture` — because under AtlasArena a
// composed frame is a sub-rect view onto a shared page and is NOT a RenderTexture. Two
// things are load-bearing about the shapes below and neither is cosmetic:
// `FakeAvatarImage` is returned as an `IAvatarImage` with NO cast, so re-narrowing
// `IAvatarImage.getImage` back to `RenderTexture` fails typecheck here; and
// `makeAvatarTexture` returns a REAL plain `Texture`, so the suites actually drive the
// value the widening exists to allow instead of an object literal that is neither type.
export class FakeAvatarImage implements IAvatarImage {
    public disposed = false;
    public placeholder = false;
    public texture: Texture | undefined = undefined;

    public isPlaceholder(): boolean {
        return this.placeholder;
    }

    public getImage(): Texture | undefined {
        return this.texture;
    }

    public getCroppedImageAsync(): Promise<ExtractedImage | undefined> {
        return Promise.resolve(undefined);
    }

    public updateFigure(): boolean {
        return false;
    }

    public setDirection(): void {}

    public getTotalFrameCount(): number {
        return 1;
    }

    public getFigure(): IAvatarFigureContainer {
        return FAKE_FIGURE;
    }

    public getPartColor(): IPartColor | undefined {
        return undefined;
    }

    public getAsset(): IGraphicAsset | undefined {
        return undefined;
    }

    public get mainAction(): IActiveActionData {
        return FAKE_ACTION;
    }

    public get avatarSpriteData(): IAvatarDataContainer | undefined {
        return undefined;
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

    public getScale(): AvatarScaleType {
        return AvatarScaleType.Large;
    }

    public forceActionUpdate(): void {}

    public get animationHasResetOnToggle(): boolean {
        return false;
    }
}

// the two members no consumer here reads, kept as named module constants so the class
// stays cast-free at its `IAvatarImage` boundary — which is the whole point of it
const FAKE_FIGURE = {} as unknown as IAvatarFigureContainer;
const FAKE_ACTION = {} as unknown as IActiveActionData;

export class StubAvatarData extends AvatarVisualizationData {
    public created: FakeAvatarImage[] = [];
    public factory: () => FakeAvatarImage = () => new FakeAvatarImage();

    // no cast: `FakeAvatarImage` satisfies `IAvatarImage` structurally, so a
    // re-narrowing of the interface goes red right here
    public override createAvatarImage(): IAvatarImage | undefined {
        const image = this.factory();

        this.created.push(image);

        return image;
    }
}

// A real plain Texture over its own (never uploaded) source — deliberately NOT a
// RenderTexture, which is exactly the shape an AtlasArena slot has downstream.
export const makeAvatarTexture = (): Texture =>
    new Texture({ source: new TextureSource({ width: 10, height: 20 }) });

const GEOMETRY = {
    scale: RoomGeometryScaleType.ZoomedIn,
    direction: new Vector3d(0, 0, 0),
    updateId: 1,
} as unknown as IRoomGeometry;

export const HARNESS_FIGURE = 'hd-180-1.hr-100-40';

export const makeAvatarHarness = (scale = RoomGeometryScaleType.ZoomedIn) => {
    const geometry = { ...GEOMETRY, scale };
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
            visualization.update(geometry, time, true, false);

            time += 41;
        },
        avatarSprite: () => visualization.getSprite(0)!,
    };
};
