import type { Texture } from 'pixi.js';

import type {
    IAnimationLayerData,
    IAvatarDataContainer,
    ISpriteDataContainer,
} from './animation';
import type { IAvatarFigureContainer } from './IAvatarFigureContainer';
import type { IPartColor } from './structure';
import {
    AvatarActionStateType,
    AvatarFigurePartType,
    AvatarScaleType,
    AvatarSetType,
} from './enum';
import { IGraphicAsset } from '../asset';
import { IActiveActionData } from './actions';
import type { ExtractedImage } from '../utils/ExtractedImage';

export interface IAvatarImage {
    dispose(): void;
    updateFigure(figure: IAvatarFigureContainer | string): boolean;
    setDirection(setType: AvatarSetType, direction: number): void;
    setDirectionAngle(setType: AvatarSetType, angle: number): void;
    getLayerData(sprite: ISpriteDataContainer): IAnimationLayerData | undefined;
    updateAnimationByFrames(frame?: number): void;
    resetAnimationFrameCounter(): void;
    // a composed avatar frame; under AtlasArena this is a sub-rect view onto a shared
    // page, so it is a Texture and never necessarily a RenderTexture of its own
    getImage(
        setType: AvatarSetType,
        hightlight: boolean,
        scale?: number,
    ): Texture | undefined;
    getCroppedImageAsync(
        setType: AvatarSetType,
        hightlight: boolean,
        scale?: number,
    ): Promise<ExtractedImage | undefined>;
    initActionAppends(): void;
    endActionAppends(): void;
    appendAction(
        action: AvatarActionStateType,
        ..._args: (AvatarActionStateType | number)[]
    ): boolean;
    disposeInactiveActionCache(): void;
    getTotalFrameCount(): number;
    getFigure(): IAvatarFigureContainer;
    getScale(): AvatarScaleType;
    getPartColor(partType: AvatarFigurePartType): IPartColor | undefined;
    getSprites(): ISpriteDataContainer[];
    getCanvasOffsets(): number[];
    getAsset(name: string): IGraphicAsset | undefined;
    getDirection(): number;
    isAnimating(): boolean;
    isPlaceholder(): boolean;
    forceActionUpdate(): void;
    readonly animationHasResetOnToggle: boolean;
    readonly mainAction: IActiveActionData;
    readonly avatarSpriteData: IAvatarDataContainer | undefined;
    readonly disposed: boolean;
}
