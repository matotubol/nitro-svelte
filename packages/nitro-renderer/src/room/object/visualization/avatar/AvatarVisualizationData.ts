import {
    AvatarGenderType,
    AvatarScaleType,
    type IAssetData,
    type IAvatarEffectListener,
    type IAvatarImage,
    type IAvatarImageListener,
    type IObjectVisualizationData,
    RoomGeometryScaleType,
} from '@nitrodevco/nitro-api';

import { GetAvatarRenderManager } from '#renderer/avatar';

export class AvatarVisualizationData implements IObjectVisualizationData {
    public initialize(_asset: IAssetData | undefined): boolean {
        return true;
    }

    public dispose(): void {}

    public createAvatarImage(
        figure: string,
        size: RoomGeometryScaleType,
        gender: AvatarGenderType,
        avatarListener: IAvatarImageListener,
        effectListener: IAvatarEffectListener | undefined = undefined,
        blocked = false,
    ): IAvatarImage | undefined {
        // TODO: render zoomed-out avatars from the native `sh_*` sprites again once the
        // `hh_human_50_*` bundles are rebuilt — the converted ones are currently empty,
        // so AvatarScaleType.Small resolves no assets at all and draws nothing. Until
        // then LargeScaledSmall produces the same 32px output by downsampling the large
        // sprites. See getFigurePartSetLibraries in AvatarAssetDownloadManager.
        const scale =
            size > RoomGeometryScaleType.AvatarSizeNormal
                ? AvatarScaleType.Large
                : AvatarScaleType.LargeScaledSmall;
        const manager = GetAvatarRenderManager();
        if (blocked) return manager.createPlaceholderImage(scale);
        return manager.createAvatarImage(
            figure,
            scale,
            gender,
            avatarListener,
            effectListener,
        );
    }

    public get layerCount(): number {
        return 0;
    }
}
