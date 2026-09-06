import { GetNitroStage, ProductPreview } from '@nitrodevco/nitro-renderer';

let nextPreviewId = 1000;

export function createProductPreview(canvas: HTMLCanvasElement): ProductPreview {
    const handle = GetNitroStage().previewer.create({
        roomId: nextPreviewId++,
        width: canvas.width,
        height: canvas.height,
    });
    handle.bindCanvas(canvas);
    return new ProductPreview(handle);
}
