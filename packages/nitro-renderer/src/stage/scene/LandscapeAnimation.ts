// AS3 LandscapeRasterizer refreshes animated planes every 500 ms.
export const landscapeAnimationTime = (time: number): number =>
    Math.floor(time / 500) * 500;

// AnimationItem speeds are world units/second. Wrap in panorama space before
// applying each plane's offset so adjacent windows see the same moving scenery.
export const landscapeItemPosition = (
    origin: number,
    speed: number,
    worldSize: number,
    pixelSize: number,
    time: number,
): number => {
    const position = origin + (worldSize > 0 ? (speed * time) / (1000 * worldSize) : 0);
    return Math.trunc((((position % 1) + 1) % 1) * pixelSize);
};
