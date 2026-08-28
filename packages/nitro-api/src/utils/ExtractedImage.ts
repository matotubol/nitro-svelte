/**
 * A rendered image read back off the GPU: a self-contained data URL plus the pixel
 * dimensions measured at readback time. Dimensions ride along because an
 * HTMLImageElement's width/height are 0 until the browser decodes the URL — consumers
 * that size layout from the image must never depend on decode timing.
 */
export type ExtractedImage = {
    url: string;
    width: number;
    height: number;
};
