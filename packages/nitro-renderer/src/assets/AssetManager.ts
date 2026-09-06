import {
    GetConfigValue,
    type IAssetData,
    type IAssetManager,
    type IGraphicAsset,
    type IGraphicAssetCollection,
    NitroLogger,
} from '@nitrodevco/nitro-api';
import JSZip from 'jszip';
import type { SpritesheetData, Texture } from 'pixi.js';
import { Spritesheet } from 'pixi.js';
import { GifSource } from 'pixi.js/gif';

import { NitroBundle, TextureUtils } from '../utils';
import { GraphicAssetCollection } from './GraphicAssetCollection';

// per-attempt cap: a hung fetch would otherwise pin its awaiter (e.g. a disposed room)
const FETCH_TIMEOUT_MS = 30_000;

// Collection eviction: every atlas is double-pinned while loaded (decoded ImageBitmap
// + GPU copy opted out of pixi's texture GC), so an unbounded collection map grows to
// the whole catalog over a long session. The sweep unloads collections that are
// unreferenced AND cold; anything unloaded re-downloads on demand through the browser
// HTTP cache. The budget bounds CPU+GPU together (byteEstimate counts both).
const COLLECTION_SWEEP_INTERVAL_MS = 60_000;
const COLLECTION_MIN_COLD_MS = 5 * 60_000;
const DEFAULT_COLLECTION_BUDGET_BYTES = 512 * 1024 * 1024;

// downloaded page images (ads, branding, badges) are keyed by URL and unrelated to any
// collection; the LRU drops references only — live rooms keep theirs reachable, and
// GC plus pixi's texture GC reclaim the rest (these sources never opt out)
const URL_TEXTURE_LIMIT = 48;

// misses are a probe-side cache; a hard cap keeps 24h of unique probe strings from
// accumulating (a reset only costs the next probe one collection scan)
const MISSING_ASSET_LIMIT = 20_000;

// never evicted: the room planes read their collection outside the manager (no
// touches), the cursor/arrow/placeholders must exist the moment any object is
// created, and nothing re-downloads any of these after boot — eviction would be
// permanent for the session
const PINNED_COLLECTIONS = new Set([
    'avatar_additions',
    'room',
    'tile_cursor',
    'selection_arrow',
    'place_holder',
    'wall_place_holder',
    'pet_place_holder',
]);

export class AssetManager implements IAssetManager {
    private _textures: Map<string, Texture> = new Map();
    // insertion order IS the recency order: gets re-insert (true LRU)
    private _urlTextures: Map<string, Texture> = new Map();
    private _collections: Map<string, GraphicAssetCollection> = new Map();
    private _assets: Map<string, IGraphicAsset> = new Map();
    private _assetOwners: Map<string, GraphicAssetCollection> = new Map();
    private _downloadPromises: Map<string, Promise<boolean>> = new Map();
    private _missingAssets: Set<string> = new Set();
    private _sweepTimer: ReturnType<typeof setInterval> | null = null;
    private _budgetBytes: number = DEFAULT_COLLECTION_BUDGET_BYTES;

    public getTexture(name: string): Texture | undefined {
        const texture = this._textures.get(name);

        if (texture) {
            // a collection-owned texture destroyed elsewhere must never be served;
            // dropping the stale entry lets a re-download re-register cleanly
            if (texture.destroyed) {
                this._textures.delete(name);

                return undefined;
            }

            return texture;
        }

        const urlTexture = this._urlTextures.get(name);

        if (!urlTexture || urlTexture.destroyed) return undefined;

        // LRU touch: re-insertion keeps hot urls at the young end of the map order
        this._urlTextures.delete(name);
        this._urlTextures.set(name, urlTexture);

        return urlTexture;
    }

    public setTexture(name: string, texture: Texture): void {
        if (!name || !texture) return;

        const existing = this._textures.get(name);

        // silent replacement of a live texture orphans it pinned; every legitimate
        // path replaces only destroyed or absent entries
        if (existing && existing !== texture && !existing.destroyed) {
            NitroLogger.error(
                `AssetManager.setTexture: replacing live texture ${name}`,
            );
        }

        texture.label = name;

        this._textures.set(name, texture);
    }

    // page images downloaded by URL: bounded, reference-dropping LRU (see header)
    private setUrlTexture(url: string, texture: Texture): void {
        texture.label = url;

        this._urlTextures.delete(url);
        this._urlTextures.set(url, texture);

        while (this._urlTextures.size > URL_TEXTURE_LIMIT) {
            const oldest = this._urlTextures.keys().next().value;

            if (oldest === undefined) break;

            this._urlTextures.delete(oldest);
        }
    }

    public getAsset(name: string): IGraphicAsset | undefined {
        if (!name || !name.length) return undefined;

        const cached = this._assets.get(name);

        if (cached) {
            this._assetOwners.get(name)?.touch();

            return cached;
        }

        // Misses are the normal path, not an error: the avatar renderer probes up to
        // four candidate names per body part and the avatar editor probes directions
        // to find one that exists. Without this the scan below runs over every loaded
        // collection on each probe. Cleared whenever a new collection lands.
        if (this._missingAssets.has(name)) return undefined;

        for (const collection of this._collections.values()) {
            if (!collection) continue;

            const existing = collection.getAsset(name);

            if (!existing) continue;

            collection.touch();
            this._assets.set(name, existing);
            this._assetOwners.set(name, collection);

            return existing;
        }

        if (this._missingAssets.size >= MISSING_ASSET_LIMIT)
            this._missingAssets.clear();

        this._missingAssets.add(name);

        return undefined;
    }

    public addAssetToCollection(
        collectionName: string,
        assetName: string,
        texture: Texture,
    ): IGraphicAsset | undefined {
        const collection = this._collections.get(collectionName);
        const asset = collection?.addAsset(
            assetName,
            texture,
            0,
            0,
            false,
            false,
            false,
            true,
        );

        if (collection && asset) {
            this._assets.set(assetName, asset);
            this._assetOwners.set(assetName, collection);
            this._missingAssets.delete(assetName);
        }

        return asset ?? undefined;
    }

    public getCollection(name: string): IGraphicAssetCollection | undefined {
        const collection = this._collections.get(name);

        collection?.touch();

        return collection;
    }

    public createCollection(
        data: IAssetData,
        spritesheet: Spritesheet | undefined,
    ): IGraphicAssetCollection | undefined {
        if (!data) return undefined;

        const existing = this._collections.get(data.type);

        if (existing) return existing;

        const collection = new GraphicAssetCollection(
            data,
            spritesheet?.textureSource,
            spritesheet?.textures,
        );

        for (const [name, texture] of collection.textures.entries())
            this.setTexture(name, texture);

        for (const [name, asset] of collection.assets.entries()) {
            if (this._assets.has(name)) continue;

            this._assets.set(name, asset);
            this._assetOwners.set(name, collection);
        }

        this._collections.set(collection.name, collection);

        // Names that missed before may resolve against this collection.
        this._missingAssets.clear();

        this.ensureSweeper();

        return collection;
    }

    public setCollectionBudgetBytes(bytes: number): void {
        if (Number.isFinite(bytes) && bytes >= 0) this._budgetBytes = bytes;
    }

    // exposed for tests and diagnostics; the sweep timer calls this once a minute
    public evictColdCollections(now: number = Date.now()): number {
        let total = 0;

        for (const collection of this._collections.values())
            total += collection.byteEstimate;

        if (total <= this._budgetBytes) return 0;

        const candidates = [...this._collections.values()]
            .filter(
                collection =>
                    !this.isPinned(collection.name) &&
                    collection.referenceCount <= 0 &&
                    now - collection.lastTouchedAt >= COLLECTION_MIN_COLD_MS,
            )
            .sort((a, b) => a.lastTouchedAt - b.lastTouchedAt);

        let evicted = 0;

        for (const collection of candidates) {
            if (total <= this._budgetBytes) break;

            total -= collection.byteEstimate;

            this.unloadCollection(collection);

            evicted++;
        }

        return evicted;
    }

    private isPinned(name: string): boolean {
        return PINNED_COLLECTIONS.has(name);
    }

    private unloadCollection(collection: GraphicAssetCollection): void {
        this._collections.delete(collection.name);

        for (const [name, owner] of this._assetOwners) {
            if (owner !== collection) continue;

            this._assetOwners.delete(name);
            this._assets.delete(name);
        }

        const source = collection.textureSource;

        for (const [name, texture] of this._textures) {
            if (
                (source && texture.source === source) ||
                collection.textures.get(name) === texture
            ) {
                this._textures.delete(name);
            }
        }

        collection.unload();
    }

    private ensureSweeper(): void {
        if (this._sweepTimer !== null || typeof setInterval === 'undefined') return;

        try {
            const configured = GetConfigValue<number>(
                'renderer.asset.cacheBudgetBytes',
            );

            if (Number.isFinite(configured) && (configured as number) > 0)
                this._budgetBytes = configured as number;
        } catch {
            // headless callers (imager) have no config surface; the default stands
        }

        this._sweepTimer = setInterval(
            () => this.evictColdCollections(),
            COLLECTION_SWEEP_INTERVAL_MS,
        );

        // node (imager, tests) must be able to exit with the singleton alive
        (this._sweepTimer as unknown as { unref?: () => void }).unref?.();
    }

    public async downloadAssets(urls: string[]): Promise<boolean> {
        if (!urls || !urls.length) return true;

        try {
            const results = await Promise.all(urls.map(url => this.downloadAsset(url)));

            return results.every(Boolean);
        } catch (err) {
            NitroLogger.error(err);

            return false;
        }
    }

    public async downloadAsset(url: string): Promise<boolean> {
        if (!url || !url.length) {
            NitroLogger.error(`Invalid url: ${url}`);

            return false;
        }

        const existing = this._downloadPromises.get(url);

        if (existing) return existing;

        const promise = this.downloadAssetInternal(url).finally(() =>
            this._downloadPromises.delete(url),);

        this._downloadPromises.set(url, promise);

        return promise;
    }

    private async downloadAssetInternal(url: string): Promise<boolean> {
        try {
            const cleanUrl = url.split(/[?#]/, 1)[0];
            const ext = cleanUrl.slice(cleanUrl.lastIndexOf('.') + 1).toLowerCase();
            const response = await this.fetchWithRetry(url);

            if (!response) return false;

            const responseData = await response.arrayBuffer();

            switch (ext) {
                case 'nitro': {
                    const zip = await JSZip.loadAsync(responseData);
                    const bundle = await NitroBundle.fromZip(zip);

                    await this.processNitroBundle(bundle);
                    break;
                }
                case 'gif': {
                    // GifSource.from eagerly composites every frame into its own
                    // full-size canvas texture; keeping the source (or a GifSprite
                    // over it) would pin all of them for as long as the stored
                    // texture lives. Gifs are served as static images here, so keep
                    // only frame 0 — self-contained, like the png path — and free
                    // the rest through the sanctioned path as the source is dropped.
                    const source = GifSource.from(responseData);
                    const [firstFrame, ...rest] = source.textures;

                    for (const texture of rest) TextureUtils.destroyTexture(texture);

                    // gif frames are CanvasSources, which keep pixi's default
                    // autoGarbageCollect=false (unlike ImageSources) — without this
                    // the GPU copy would outlive the LRU dereference forever
                    firstFrame.source.autoGarbageCollect = true;

                    this.setUrlTexture(url, firstFrame);
                    break;
                }
                case 'png': {
                    this.setUrlTexture(
                        url,
                        await TextureUtils.createPngTexture(responseData),
                    );
                    break;
                }
                default: {
                    throw new Error(`Invalid asset extension: ${ext}`);
                }
            }

            return true;
        } catch (err) {
            NitroLogger.error(err);

            return false;
        }
    }

    private async fetchWithRetry(
        url: string,
        maxAttempts: number = 3,
    ): Promise<Response | undefined> {
        let lastError: unknown;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                const response = await fetch(url, {
                    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
                });

                if (response.ok) return response;

                lastError = new Error(
                    `Asset request failed (${response.status}): ${url}`,
                );

                if (response.status < 500 && response.status !== 429) break;
            } catch (error) {
                lastError = error;
            }

            if (attempt < maxAttempts) {
                await new Promise(resolve => setTimeout(resolve, attempt * 250));
            }
        }

        NitroLogger.error(lastError ?? new Error(`Asset request failed: ${url}`));

        return undefined;
    }

    public get collections(): Map<string, IGraphicAssetCollection> {
        return this._collections;
    }

    private async processNitroBundle(bundle: NitroBundle): Promise<void> {
        if (!bundle) return;

        let assetData: IAssetData & { name?: string } = { type: '' };
        let spritesheet: Spritesheet | undefined = undefined;

        for (const key in bundle.files) {
            const name = key.substring(0, key.lastIndexOf('.'));
            const value = bundle.files[key];

            try {
                if (name.endsWith('_spritesheet')) {
                    const spritesheetData = value as SpritesheetData;

                    if (!spritesheetData.meta?.image) continue;

                    const texture = bundle.textures[spritesheetData.meta.image];

                    if (texture) {
                        spritesheet = new Spritesheet(texture, spritesheetData);

                        await spritesheet.parse();

                        this.setTexture(name, texture);
                    }
                } else {
                    assetData = { ...assetData, ...value };
                }
            } catch (err) {
                NitroLogger.error(err);

                continue;
            }
        }

        // `type` describes the asset contents (hr, ch, furniture, ...), not the
        // identity of the downloaded library. Figure scale variants frequently
        // share a type, so using it as the collection key makes whichever request
        // finishes last replace the other. Converted bundles expose their stable
        // library identity as `name`; furniture bundles without a name keep type.
        if (assetData.name) assetData.type = assetData.name;

        this.createCollection(assetData, spritesheet);
    }
}
