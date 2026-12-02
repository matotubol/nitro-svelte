import type { EtchingPosition, NativeFont, RasterCache } from './air32/types';
import {
    Air32NativeTextRenderer,
    layoutNativeText,
    layoutNormalText,
    resolveLineMetrics,
} from './air32/Air32NativeTextRenderer';
import { prepareAir32NativeBundle } from './air32/nativeFont';

export interface FlashLabelFormat {
    fontSize: number;
    antiAliasType: 'advanced' | 'normal';
    italic?: boolean;
    sharpness?: number;
    thickness?: number;
    preserveStrokeWeight?: boolean;
    color?: number;
    kerning?: boolean;
    letterSpacing?: number;
    underline?: boolean;
    etchingColor?: number;
    etchingPosition?: EtchingPosition;
}

const GLYPH_STAND_INS: Readonly<Record<string, string>> = {
    '\u00a0': ' ',
    '\u00b4': "'",
    '\u2018': "'",
    '\u2019': "'",
    '\u201a': "'",
    '\u201b': "'",
    '\u2032': "'",
    '\u201c': '"',
    '\u201d': '"',
    '\u201e': '"',
    '\u2033': '"',
    '\u2010': '-',
    '\u2011': '-',
    '\u2012': '-',
    '\u2013': '-',
    '\u2014': '-',
    '\u2212': '-',
};

const drawsGlyph = (font: NativeFont, code: number): boolean => {
    const glyph = font.swfGlyphs.get(code);

    return glyph !== undefined && (!glyph.hasInk || font.profile.glyphs.has(code));
};

const MAX_BITMAP_EDGE = 16384;
const MAX_BITMAP_PIXELS = 2 * 1024 * 1024;

interface FlashTextLayout {
    width: number;
    lineHeight?: number;
    maxLines?: number;
    center?: boolean;
    firstLineInset?: number;
}

function ellipsize(
    text: string,
    fits: (value: string) => boolean,
    ellipsis: string,
): string | null {
    if (!fits(ellipsis)) return null;
    let lo = 0;
    let hi = text.length;
    while (lo < hi) {
        const midpoint = Math.ceil((lo + hi) / 2);
        if (fits(text.slice(0, midpoint).trimEnd() + ellipsis)) lo = midpoint;
        else hi = midpoint - 1;
    }
    return text.slice(0, lo).trimEnd() + ellipsis;
}

function wrapLines(
    text: string,
    fits: (value: string, index: number) => boolean,
    maxLines = Infinity,
    ellipsis = '…',
    firstLineInset = 0,
): string[] | null {
    const lines: string[] = [];

    for (const paragraph of text.split('\n')) {
        let line = '';
        for (const word of paragraph.trim().split(/[^\S\u00a0]+/)) {
            const candidate = line ? `${line} ${word}` : word;
            if (fits(candidate, lines.length)) {
                line = candidate;
                continue;
            }

            if (line || (lines.length === 0 && firstLineInset > 0)) lines.push(line);
            if (fits(word, lines.length)) {
                line = word;
                continue;
            }
            line = '';

            for (const character of word) {
                if (!fits(line + character, lines.length)) {
                    if (!line || !fits(character, lines.length + 1)) return null;
                    lines.push(line);
                    line = '';
                }
                line += character;
            }
        }
        lines.push(line);
        if (lines.length > maxLines) break;
    }

    if (lines.length <= maxLines) return lines;
    lines.length = maxLines;
    const last = ellipsize(
        lines[maxLines - 1],
        value => fits(value, maxLines - 1),
        ellipsis,
    );
    if (last === null) return null;
    lines[maxLines - 1] = last;
    return lines;
}

function unpremultiply(pixels: Uint8ClampedArray): void {
    for (let offset = 0; offset < pixels.length; offset += 4) {
        const alpha = pixels[offset + 3];
        if (alpha === 0 || alpha === 255) continue;

        for (let channel = 0; channel < 3; channel++) {
            pixels[offset + channel] = Math.min(
                255,
                Math.round((pixels[offset + channel] * 255) / alpha),
            );
        }
    }
}

/**
 * Layout and returned field metrics use CSS pixels. The rasterScale controls
 * the density of the RGBA buffer described by pixelWidth and pixelHeight.
 */
export const createFlashTextRenderer = (bundle: unknown) => {
    const font = prepareAir32NativeBundle(bundle);
    const renderer = new Air32NativeTextRenderer(font);
    const rasterCache: RasterCache = { entries: new Map(), bytes: 0 };

    const render = (
        text: string,
        format: FlashLabelFormat,
        bounds?: FlashTextLayout,
        rasterScale = 1,
    ) => {
        const { fontSize, antiAliasType } = format;
        const normal = antiAliasType === 'normal';
        const kerning = format.kerning ?? !normal;
        const {
            width: availableWidth = Infinity,
            lineHeight,
            maxLines,
            center,
            firstLineInset = 0,
        } = bounds ?? {};

        if (!text || text.length > 4096 || /\t/.test(text)) return null;
        if (!Number.isFinite(rasterScale) || rasterScale <= 0) return null;
        if (!Number.isSafeInteger(fontSize) || fontSize < 1 || fontSize > 256)
            return null;
        if (lineHeight === undefined && /[\r\n]/.test(text)) return null;
        if (availableWidth <= 0) return null;
        if (
            !Number.isSafeInteger(firstLineInset) ||
            firstLineInset < 0 ||
            firstLineInset >= availableWidth
        )
            return null;
        if (
            lineHeight !== undefined &&
            (!Number.isSafeInteger(lineHeight) || lineHeight <= 0)
        ) {
            return null;
        }
        if (
            maxLines !== undefined &&
            (!Number.isSafeInteger(maxLines) || maxLines <= 0)
        ) {
            return null;
        }

        let run = '';
        for (const character of text.replace(/\r\n?/g, '\n')) {
            if (character === '\n') {
                run += character;
                continue;
            }

            const glyph = drawsGlyph(font, character.codePointAt(0) ?? -1)
                ? character
                : GLYPH_STAND_INS[character];

            if (!glyph || !drawsGlyph(font, glyph.charCodeAt(0))) return null;

            run += glyph;
        }

        const layout = (line: string) =>
            normal
                ? layoutNormalText(
                      font,
                      line,
                      fontSize,
                      kerning,
                      'units',
                      format.letterSpacing,
                  )
                : layoutNativeText(font, line, fontSize, kerning, format.letterSpacing);
        const fits = (line: string, index = 0) =>
            layout(line).fieldWidth + (index === 0 ? firstLineInset : 0) <=
            availableWidth;
        const ellipsis = drawsGlyph(font, 0x2026) ? '…' : '...';
        const singleLine =
            lineHeight === undefined && !fits(run)
                ? ellipsize(run, fits, ellipsis)
                : run;
        if (singleLine === null) return null;
        const lines =
            lineHeight === undefined
                ? [singleLine]
                : wrapLines(run, fits, maxLines, ellipsis, firstLineInset);

        if (!lines?.length) return null;

        const maxWidth = Math.max(
            ...lines.map(
                (line, index) =>
                    layout(line).fieldWidth + (index === 0 ? firstLineInset : 0),
            ),
        );
        const fieldHeight = Math.ceil(
            resolveLineMetrics(font.swfFont, fontSize).fieldHeight,
        );
        // The line buffers coexist until composition. Include overlapping lines and
        // the AIR italic overhang in the preallocation check.
        const widthLimit = Math.ceil(
            (Math.ceil(maxWidth) + (format.italic ? Math.ceil(fontSize / 2) + 1 : 0)) *
                rasterScale,
        );
        const physicalLineHeight = Math.ceil(fieldHeight * rasterScale);
        const compositeHeight = Math.ceil(
            ((lines.length - 1) * (lineHeight ?? 0) + fieldHeight) * rasterScale,
        );
        const heightLimit = Math.max(
            compositeHeight,
            lines.length * physicalLineHeight,
        );
        if (
            maxWidth > MAX_BITMAP_EDGE ||
            widthLimit > MAX_BITMAP_EDGE ||
            compositeHeight > MAX_BITMAP_EDGE ||
            widthLimit * heightLimit > MAX_BITMAP_PIXELS
        ) {
            return null;
        }

        const bitmaps = lines.map(line => {
            const bitmap = renderer.renderRetained(line, {
                size: fontSize,
                color: format.color ?? 0,
                antiAliasType,
                gridFitType: 'pixel',
                thickness: format.thickness,
                sharpness: format.sharpness,
                preserveStrokeWeight: format.preserveStrokeWeight,
                kerning,
                letterSpacing: format.letterSpacing,
                textDecoration: format.underline ? 'underline' : undefined,
                fontStyle: format.italic ? 'italic' : 'normal',
                stageQuality: 'low',
                normalPenLayout: 'units',
                etchingColor: format.etchingColor,
                etchingPosition: format.etchingPosition,
                rasterScale,
                rasterCache,
            });
            return {
                width: bitmap.logicalWidth,
                height: bitmap.logicalHeight,
                textWidth: bitmap.textWidth,
                pixelWidth: bitmap.width,
                pixelHeight: bitmap.height,
                pixels: bitmap.retainedPixels,
            };
        });
        const first = bitmaps[0];
        if (
            lineHeight === undefined ||
            (bitmaps.length === 1 && firstLineInset === 0)
        ) {
            if (first.width > availableWidth) return null;
            unpremultiply(first.pixels);
            return { ...first, lines: 1 };
        }

        const width = Math.max(
            ...bitmaps.map(
                (bitmap, index) => bitmap.width + (index === 0 ? firstLineInset : 0),
            ),
        );
        const height = (bitmaps.length - 1) * lineHeight + first.height;
        if (width > availableWidth) return null;
        const pixelWidth = Math.ceil(width * rasterScale);
        const pixelHeight = Math.ceil(height * rasterScale);
        const pixels = new Uint8ClampedArray(pixelWidth * pixelHeight * 4);

        for (const [index, bitmap] of bitmaps.entries()) {
            const source = bitmap.pixels;
            const offsetLeft = index === 0 ? firstLineInset : 0;
            const left =
                offsetLeft +
                (center ? Math.floor((width - bitmap.width - offsetLeft) / 2) : 0);
            const pixelLeft = Math.min(
                pixelWidth - bitmap.pixelWidth,
                Math.round(left * rasterScale),
            );
            const pixelTop = Math.min(
                pixelHeight - bitmap.pixelHeight,
                Math.round(index * lineHeight * rasterScale),
            );
            for (let y = 0; y < bitmap.pixelHeight; y++) {
                for (let x = 0; x < bitmap.pixelWidth; x++) {
                    const offset = (y * bitmap.pixelWidth + x) * 4;
                    const alpha = source[offset + 3];
                    if (alpha === 0) continue;
                    const target = ((pixelTop + y) * pixelWidth + pixelLeft + x) * 4;
                    for (let channel = 0; channel < 4; channel++) {
                        pixels[target + channel] =
                            source[offset + channel] +
                            Math.round(
                                (pixels[target + channel] * (255 - alpha)) / 255,
                            );
                    }
                }
            }
        }

        // Canvas ImageData takes straight alpha. AIR uses premultiplied color.
        unpremultiply(pixels);
        const textWidth = Math.max(
            ...bitmaps.map(
                (bitmap, index) =>
                    bitmap.textWidth + (index === 0 ? firstLineInset : 0),
            ),
        );
        return {
            width,
            height,
            pixelWidth,
            pixelHeight,
            pixels,
            lines: bitmaps.length,
            textWidth,
        };
    };
    return Object.assign(render, {
        lineHeight: (size: number) =>
            Math.round(resolveLineMetrics(font.swfFont, size).textHeight),
    });
};

export type FlashTextRenderer = ReturnType<typeof createFlashTextRenderer>;
