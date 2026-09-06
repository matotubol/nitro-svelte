import type { IAssetData } from '@nitrodevco/nitro-api';
import type { SpritesheetData } from 'pixi.js';

interface NitroAtlasManifest {
    format: 'nitro-atlas';
    version: 1;
    library: string;
    collection?: string;
    documents: { data?: IAssetData; spritesheet?: SpritesheetData }[];
    images: string[];
}

function record(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// These fields have array contracts even when legacy Nitro encoded keyed objects.
// Refuse stale conversion output before it reaches visualization constructors.
function validateVisualizationArrays(value: unknown): void {
    if (!record(value)) throw new Error('Invalid visualization metadata');
    for (const key of ['layers', 'directions', 'colors', 'animations', 'gestures',
        'frameSequences', 'frames', 'offsets']) {
        const children = value[key];
        if (children === undefined) continue;
        if (!Array.isArray(children)) throw new Error(`Visualization ${key} must be normalized arrays`);
        for (const child of children) validateVisualizationArrays(child);
    }
    if (value.postures !== undefined) {
        if (!record(value.postures) || (value.postures.postures !== undefined && !Array.isArray(value.postures.postures)))
            throw new Error('Postures must be normalized arrays');
    }
}

export function parseNitroAtlasManifest(value: unknown): NitroAtlasManifest {
    if (
        !record(value) ||
        value.format !== 'nitro-atlas' ||
        value.version !== 1 ||
        typeof value.library !== 'string' ||
        !value.library.trim() ||
        !Array.isArray(value.documents) ||
        !value.documents.length ||
        !Array.isArray(value.images)
    )
        throw new Error('Invalid nitro-atlas manifest or unsupported version');

    if (value.collection !== undefined && (typeof value.collection !== 'string' || !value.collection.trim()))
        throw new Error('Invalid collection identity');

    const images = new Set<string>();
    for (const image of value.images) {
        if (
            typeof image !== 'string' ||
            !/^[a-zA-Z0-9_./-]+\.(png|webp)$/i.test(image) ||
            image.startsWith('/') ||
            image.split('/').some(part => part === '..' || !part) ||
            images.has(image)
        )
            throw new Error('Invalid or duplicate atlas image path');
        images.add(image);
    }
    for (const document of value.documents) {
        if (
            !record(document) ||
            (!record(document.data) && !record(document.spritesheet))
        )
            throw new Error('Invalid atlas document');
        if (document.data !== undefined) {
            if (!record(document.data)) throw new Error('Invalid asset data');
            for (const key of ['name', 'type']) {
                if (document.data[key] !== undefined && typeof document.data[key] !== 'string')
                    throw new Error(`Invalid asset ${key}`);
            }
            for (const key of [
                'assets',
                'aliases',
                'animations',
                'palettes',
                'visualizations',
            ]) {
                if (
                    document.data[key] !== undefined &&
                    !Array.isArray(document.data[key])
                )
                    throw new Error(`Asset ${key} must be normalized arrays`);
            }
        }
        if (record(document.data) && Array.isArray(document.data.visualizations)) {
            for (const visualization of document.data.visualizations)
                validateVisualizationArrays(visualization);
        }
        if (document.spritesheet !== undefined) {
            const sheet = document.spritesheet;
            if (
                !record(sheet) ||
                !record(sheet.frames) ||
                !record(sheet.meta) ||
                typeof sheet.meta.image !== 'string' ||
                !images.has(sheet.meta.image)
            )
                throw new Error('Spritesheet refers to an undeclared atlas image');
            if (sheet.meta.scale !== undefined && Number(sheet.meta.scale) !== 1)
                throw new Error('Atlas scale must be 1');
            for (const item of Object.values(sheet.frames)) {
                if (!record(item) || !record(item.frame))
                    throw new Error('Invalid atlas frame');
                const { x, y, w, h } = item.frame;
                if (
                    ![x, y, w, h].every(
                        n => typeof n === 'number' && Number.isInteger(n) && n >= 0,
                    ) ||
                    (w === 0) !== (h === 0)
                )
                    throw new Error('Invalid atlas frame rectangle');
            }
        }
    }
    return value as unknown as NitroAtlasManifest;
}

export function mergeAtlasDocuments(manifest: NitroAtlasManifest): IAssetData {
    const merged: Record<string, unknown> = { type: '' };
    for (const document of manifest.documents) {
        if (!document.data) continue;
        for (const [key, value] of Object.entries(document.data)) {
            if (Array.isArray(value))
                merged[key] = [...((merged[key] as unknown[]) ?? []), ...value];
            else if (
                merged[key] !== undefined &&
                merged[key] !== '' &&
                JSON.stringify(merged[key]) !== JSON.stringify(value)
            )
                throw new Error(`Conflicting asset metadata: ${key}`);
            else merged[key] = value;
        }
    }
    return merged as unknown as IAssetData;
}
