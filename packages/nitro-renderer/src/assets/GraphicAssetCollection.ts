import type {
    IAsset,
    IAssetData,
    IAssetPalette,
    IGraphicAsset,
    IGraphicAssetCollection,
    IGraphicAssetPalette,
} from '@nitrodevco/nitro-api';
import type { Texture, TextureSource } from 'pixi.js';

import { TextureUtils } from '../utils/TextureUtils';
import { GraphicAsset } from './GraphicAsset';
import { GraphicAssetPalette } from './GraphicAssetPalette';

export class GraphicAssetCollection implements IGraphicAssetCollection {
    private static PALETTE_ASSET_DISPOSE_THRESHOLD: number = 10;

    private _referenceCount: number = 0;
    // last time the AssetManager served anything from this collection; the eviction
    // sweep only unloads collections that are both unreferenced and cold
    private _lastTouchedAt: number = Date.now();
    private _unloaded: boolean = false;

    private _type: string;
    private _textureSources: Set<TextureSource>;
    private _data: IAssetData;
    private _textures: Map<string, Texture>;
    private _assets: Map<string, IGraphicAsset>;
    private _palettes: Map<number, IGraphicAssetPalette>;
    private _paletteAssetNames: string[];

    constructor(
        data: IAssetData,
        source: TextureSource | undefined,
        textures: Record<string, Texture> | undefined,
        libraryName: string = data.type,
        sources: TextureSource[] = source ? [source] : [],
    ) {
        if (!data) throw new Error('invalid_collection');

        this._type = libraryName;
        this._textureSources = new Set(sources);

        // atlases are session-lifetime by design; ImageSource defaults GPU GC to on,
        // which would evict off-screen atlases and hitch on re-upload (one write per source)
        for (const atlas of this._textureSources) atlas.autoGarbageCollect = false;

        this._data = data;
        this._textures = new Map();
        this._assets = new Map();
        this._palettes = new Map();
        this._paletteAssetNames = [];

        try {
            this.addLibraryAsset(textures);
            this.define(data);
        } catch (error) {
            // Construction has not transferred ownership to the manager yet.
            // Recycle assets/palettes; the loader still owns source/frame cleanup.
            this.dispose();
            throw error;
        }
    }

    public static removeFileExtension(name: string): string {
        return name.substring(0, name.lastIndexOf('.')) || name;
    }

    public dispose(): void {
        if (this._palettes) this._palettes.clear();

        if (this._paletteAssetNames) {
            this.disposePaletteAssets();

            this._paletteAssetNames = [];
        }

        if (this._assets) {
            for (const asset of this._assets.values()) asset.recycle();

            this._assets.clear();
        }
    }

    public touch(): void {
        this._lastTouchedAt = Date.now();
    }

    public get lastTouchedAt(): number {
        return this._lastTouchedAt;
    }

    public get unloaded(): boolean {
        return this._unloaded;
    }

    // the atlas is double-pinned while loaded: decoded ImageBitmap on the CPU
    // (hitmaps and palette remaps read it) plus the GPU copy that opted out of
    // pixi's texture GC — both counted against the eviction budget
    public get byteEstimate(): number {
        if (!this._textureSources.size) return 65536;

        let bytes = 0;
        for (const source of this._textureSources)
            bytes += source.pixelWidth * source.pixelHeight * 4 * 2;
        return bytes;
    }

    // Full teardown for eviction: after this the collection serves nothing and the
    // manager re-downloads the library on next demand (the browser HTTP cache makes
    // that cheap). Destroys the frame textures, the atlas source, and eagerly closes
    // the decoded ImageBitmap — the single biggest retained block per library.
    public unload(): void {
        if (this._unloaded) return;

        this._unloaded = true;

        this.dispose();

        for (const texture of this._textures.values()) {
            if (!texture.destroyed) texture.destroy(false);
        }

        this._textures.clear();

        for (const source of this._textureSources) {
            const resource = (
                source as unknown as { resource?: { close?: () => void } }
            ).resource;

            TextureUtils.destroySource(source);

            // destroy() drops the reference but never closes; close releases the
            // decoded pixels now instead of at the GC's leisure
            resource?.close?.();
        }

        this._textureSources.clear();
    }

    public define(data: IAssetData): void {
        const assets = data.assets;
        const palettes = data.palettes;

        if (assets) this.defineAssets(assets);

        if (palettes) this.definePalettes(palettes);
    }

    public getAssetWithPalette(
        name: string,
        paletteId: number,
    ): IGraphicAsset | undefined {
        const saveName = name + '@' + paletteId;

        let asset = this.getAsset(saveName);

        if (asset) return asset;

        asset = this.getAsset(name);

        if (!asset || !asset.texture || !asset.usesPalette) return undefined;

        const palette = this.getPalette(paletteId);

        if (!palette) return asset;

        const texture = palette.applyPalette(asset.texture);

        if (!texture) return asset;

        this._paletteAssetNames.push(saveName);

        return this.addAsset(
            saveName,
            texture,
            asset.x,
            asset.y,
            asset.flipH,
            asset.flipV,
        );
    }

    public getPaletteColors(paletteId: number): number[] {
        const palette = this.getPalette(paletteId);

        if (palette) return [palette.primaryColor, palette.secondaryColor];

        return [0, 0];
    }

    public addAsset(
        name: string,
        texture: Texture,
        x: number = 0,
        y: number = 0,
        flipH: boolean = false,
        flipV: boolean = false,
        usesPalette: boolean = false,
        replace: boolean = false,
    ): IGraphicAsset | undefined {
        if (!name || !texture) return undefined;

        let asset = this._assets.get(name) as GraphicAsset;

        if (asset) {
            if (!replace) return undefined;

            this.disposeAsset(name);
        }

        asset = GraphicAsset.createAsset(
            name,
            name,
            texture,
            x,
            y,
            flipH,
            flipV,
            usesPalette,
        );

        this._assets.set(name, asset);

        return asset;
    }

    public disposeAsset(name: string): void {
        const asset = this._assets.get(name);

        if (!asset || !this._assets.delete(name)) return;

        if (asset.texture) {
            const isSubTexture =
                asset.texture.frame.x !== 0 ||
                asset.texture.frame.y !== 0 ||
                asset.texture.frame.width !== asset.texture.source.width ||
                asset.texture.frame.height !== asset.texture.source.height;

            if (!isSubTexture && !this._textureSources.has(asset.texture.source))
                TextureUtils.destroyTexture(asset.texture);
        }

        asset.recycle();
    }

    public getAsset(name: string): IGraphicAsset | undefined {
        return this._assets.get(name);
    }

    public getTexture(name: string): Texture | undefined {
        return this._textures.get(name);
    }

    public getPalette(paletteId: number): IGraphicAssetPalette | undefined {
        return this._palettes.get(paletteId);
    }

    public addReference(): void {
        this._referenceCount++;
    }

    public removeReference(): void {
        this._referenceCount--;

        if (this._referenceCount <= 0) {
            this._referenceCount = 0;

            this.disposePaletteAssets(false);
        }
    }

    public get referenceCount(): number {
        return this._referenceCount;
    }

    public get name(): string {
        return this._type;
    }

    public get data(): IAssetData {
        return this._data;
    }

    public get textureSource(): TextureSource | undefined {
        return this._textureSources.values().next().value;
    }

    public get textureSources(): ReadonlySet<TextureSource> {
        return this._textureSources;
    }

    public get textures(): Map<string, Texture> {
        return this._textures;
    }

    public get assets(): Map<string, IGraphicAsset> {
        return this._assets;
    }

    public get palettes(): Map<number, IGraphicAssetPalette> {
        return this._palettes;
    }

    private defineAssets(assets: IAsset[]): void {
        for (const asset of assets) {
            // A converted atlas can contain its own pixels for an alias whose source
            // lives in another library (the two skateboards share alternate facings).
            const source = asset.source && this._textures.has(asset.source)
                ? asset.source
                : asset.name;
            const x = -(asset.x || 0);
            const y = -(asset.y || 0);
            const flipH = asset.flipH ?? false;
            const flipV = asset.flipV ?? false;
            const usesPalette = asset.usesPalette ?? false;
            const texture = this.getTexture(source);

            if (!texture) continue;

            this._assets.set(
                asset.name,
                GraphicAsset.createAsset(
                    asset.name,
                    source,
                    texture,
                    x,
                    y,
                    flipH,
                    flipV,
                    usesPalette,
                ),
            );
        }
    }

    private definePalettes(palettes: IAssetPalette[]): void {
        for (const palette of palettes) {
            if (this._palettes.get(palette.id)) continue;

            let colorOne = 0xffffff;
            let colorTwo = 0xffffff;

            let color = palette.color1;

            if (color && color.length > 0) colorOne = parseInt(color, 16);

            color = palette.color2;

            if (color && color.length > 0) colorTwo = parseInt(color, 16);

            if (palette.rgb)
                this._palettes.set(
                    palette.id,
                    new GraphicAssetPalette(palette.rgb, colorOne, colorTwo),
                );
        }
    }

    private addLibraryAsset(textures: Record<string, Texture> | undefined): void {
        if (!textures) return;

        for (const name in textures) {
            const texture = textures[name];

            if (!texture) continue;

            this._textures.set(
                GraphicAssetCollection.removeFileExtension(name),
                texture,
            );
        }
    }

    private disposePaletteAssets(disposeAll: boolean = true): void {
        if (this._paletteAssetNames) {
            if (
                disposeAll ||
                this._paletteAssetNames.length >
                    GraphicAssetCollection.PALETTE_ASSET_DISPOSE_THRESHOLD
            ) {
                for (const name of this._paletteAssetNames) this.disposeAsset(name);

                this._paletteAssetNames = [];
            }
        }
    }
}
