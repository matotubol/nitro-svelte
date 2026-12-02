import { GetNitroStage } from '@nitrodevco/nitro-renderer';

export function setGroupBadgeSource(
    source: (code: string) => Promise<HTMLCanvasElement | undefined>,
): () => void {
    return GetNitroStage().setGroupBadgeSource(source);
}
