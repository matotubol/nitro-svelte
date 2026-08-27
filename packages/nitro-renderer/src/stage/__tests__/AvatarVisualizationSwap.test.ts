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
import { describe, expect, it } from 'vitest';

import { AvatarVisualization } from '../../room/object/visualization/avatar/AvatarVisualization';
import { AvatarVisualizationData } from '../../room/object/visualization/avatar/AvatarVisualizationData';

// The invariant under test: the avatar sprite's texture only ever advances —
// nothing → placeholder → real — and the image behind the on-screen texture is
// disposed only after its replacement's first successful compose (or with the
// visualization). A regression here is the room-entry double blink.

class FakeAvatarImage {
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

class StubAvatarData extends AvatarVisualizationData {
    public created: FakeAvatarImage[] = [];
    public factory: () => FakeAvatarImage = () => new FakeAvatarImage();

    public override createAvatarImage(): IAvatarImage | undefined {
        const image = this.factory();

        this.created.push(image);

        return image as unknown as IAvatarImage;
    }
}

const makeTexture = (): RenderTexture =>
    ({ width: 10, height: 20 }) as unknown as RenderTexture;

const GEOMETRY = {
    scale: RoomGeometryScaleType.ZoomedIn,
    direction: new Vector3d(0, 0, 0),
    updateId: 1,
} as unknown as IRoomGeometry;

const FIGURE = 'hd-180-1.hr-100-40';

const makeHarness = () => {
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

    values.set(RoomObjectVariableEnum.Figure, FIGURE);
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

describe('AvatarVisualization atomic texture swap', () => {
    it('presents a composed image and keeps placeholder alpha only while placeholding', () => {
        const harness = makeHarness();
        const ghost = new FakeAvatarImage();

        ghost.placeholder = true;
        ghost.texture = makeTexture();

        harness.data.factory = () => ghost;
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(ghost.texture);
        expect(harness.avatarSprite().alpha).toBe(150);

        const real = new FakeAvatarImage();

        real.texture = makeTexture();
        harness.data.factory = () => real;
        harness.visualization.resetFigure(FIGURE);
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(real.texture);
        expect(harness.avatarSprite().alpha).toBe(255);
        expect(ghost.disposed).toBe(true);
        expect(real.disposed).toBe(false);
    });

    it('keeps the previous texture on screen while the replacement cannot compose yet', () => {
        const harness = makeHarness();
        const first = new FakeAvatarImage();

        first.texture = makeTexture();
        harness.data.factory = () => first;
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(first.texture);

        const pending = new FakeAvatarImage();

        harness.data.factory = () => pending;
        harness.visualization.resetFigure(FIGURE);
        harness.tick();

        // replacement created but not composable: the old frame must stay up and
        // the old image must stay alive — this was the Texture.EMPTY blink
        expect(harness.avatarSprite().texture).toBe(first.texture);
        expect(first.disposed).toBe(false);

        pending.texture = makeTexture();

        // the retry pressure re-opens the frame gate without any model change
        harness.tick();
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(pending.texture);
        expect(first.disposed).toBe(true);
    });

    it('retries composing every few ticks for as long as the swap stays pending', () => {
        const harness = makeHarness();
        const first = new FakeAvatarImage();

        first.texture = makeTexture();
        harness.data.factory = () => first;
        harness.tick();

        const pending = new FakeAvatarImage();

        harness.data.factory = () => pending;
        harness.visualization.resetFigure(FIGURE);
        harness.tick();

        for (let i = 0; i < 6; i++) harness.tick();

        expect(harness.avatarSprite().texture).toBe(first.texture);

        pending.texture = makeTexture();

        harness.tick();
        harness.tick();

        expect(harness.avatarSprite().texture).toBe(pending.texture);
    });

    it('dispose during a pending swap releases both the retired and the pending image', () => {
        const harness = makeHarness();
        const first = new FakeAvatarImage();

        first.texture = makeTexture();
        harness.data.factory = () => first;
        harness.tick();

        const pending = new FakeAvatarImage();

        harness.data.factory = () => pending;
        harness.visualization.resetFigure(FIGURE);
        harness.tick();

        harness.visualization.dispose();

        expect(first.disposed).toBe(true);
        expect(pending.disposed).toBe(true);
    });

    it('a gender change rebuilds the image without blanking the sprite', () => {
        const harness = makeHarness();
        const first = new FakeAvatarImage();

        first.texture = makeTexture();
        harness.data.factory = () => first;
        harness.tick();

        const rebuilt = new FakeAvatarImage();

        rebuilt.texture = makeTexture();
        harness.data.factory = () => rebuilt;
        harness.values.set(RoomObjectVariableEnum.Gender, AvatarGenderType.Female);
        harness.bumpModel();
        harness.tick();

        expect(harness.data.created.length).toBe(2);
        expect(harness.avatarSprite().texture).toBe(rebuilt.texture);
        expect(first.disposed).toBe(true);
    });

    it('addition sprites do not accumulate across action passes', () => {
        const harness = makeHarness();
        const image = new FakeAvatarImage();

        image.texture = makeTexture();
        harness.data.factory = () => image;
        harness.values.set(RoomObjectVariableEnum.FigureNumberValue, 3);
        harness.tick();

        const total = harness.visualization.totalSprites;

        expect(total).toBe(3);

        for (let i = 0; i < 3; i++) {
            harness.bumpModel();
            harness.tick();
        }

        expect(harness.visualization.totalSprites).toBe(total);
    });
});
