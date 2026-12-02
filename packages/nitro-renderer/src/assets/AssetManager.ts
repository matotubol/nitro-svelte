import {
    type IAssetData,
    type IAssetManager,
    type IGraphicAsset,
    type IGraphicAssetCollection,
    NitroLogger,
} from '@nitrodevco/nitro-api';
import type { Texture } from 'pixi.js';
import { Spritesheet } from 'pixi.js';
import { GifSource } from 'pixi.js/gif';

import { getRendererConfig } from '../stage/config/RendererConfig';
import { TextureUtils } from '../utils/TextureUtils';
import { GraphicAssetCollection } from './GraphicAssetCollection';
import { mergeAtlasDocuments, parseNitroAtlasManifest } from './NitroAtlasManifest';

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
const MANIFEST_URL_LIMIT = 4096;

// never evicted: the room planes read their collection outside the manager (no
// touches), the cursor/arrow/placeholders must exist the moment any object is
// created, and nothing re-downloads any of these after boot — eviction would be
// permanent for the session
const PINNED_COLLECTIONS = new Set([
    'avatar_additions',
    'figures/hh_human_item', // Carry and use actions borrow this core atlas independently of the worn figure.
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
    private _libraryPromises = new Map<string, Promise<void>>();
    // URL aliases only; bounded and removed with their collection on eviction.
    private _manifestCollections = new Map<string, string>();
    private _activeManifests = 0;
    private _manifestWaiters: (() => void)[] = [];
    private _activeImages = 0;
    private _imageWaiters: (() => void)[] = [];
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

        return this.registerCollection(collection);
    }

    private registerCollection(
        collection: GraphicAssetCollection,
    ): GraphicAssetCollection {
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
        for (const [url, name] of this._manifestCollections) {
            if (name === collection.name) this._manifestCollections.delete(url);
        }

        for (const [name, owner] of this._assetOwners) {
            if (owner !== collection) continue;

            this._assetOwners.delete(name);
            this._assets.delete(name);
        }

        for (const [name, texture] of this._textures) {
            if (
                collection.textureSources.has(texture.source) ||
                collection.textures.get(name) === texture
            ) {
                this._textures.delete(name);
            }
        }

        collection.unload();
    }

    private ensureSweeper(): void {
        if (this._sweepTimer !== null || typeof setInterval === 'undefined') return;

        // unset in headless hosts (imager, tests), where the default stands
        const configured = getRendererConfig<number>('renderer.asset.cacheBudgetBytes');

        if (configured !== undefined && Number.isFinite(configured) && configured > 0)
            this._budgetBytes = configured;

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

        const collectionName = this._manifestCollections.get(url);
        if (collectionName && this.getCollection(collectionName)) return true;

        const isImage = /\.(?:gif|png)(?:[?#]|$)/i.test(url);
        const load = isImage
            ? this.withImageSlot(() => this.downloadAssetInternal(url))
            : this.downloadAssetInternal(url);
        const promise = load.finally(() => this._downloadPromises.delete(url));

        this._downloadPromises.set(url, promise);

        return promise;
    }

    private async downloadAssetInternal(url: string): Promise<boolean> {
        try {
            const cleanUrl = url.split(/[?#]/, 1)[0];
            const ext = cleanUrl.slice(cleanUrl.lastIndexOf('.') + 1).toLowerCase();
            const responseData = await this.fetchAssetBytes(url, ext === 'json');

            if (!responseData) return false;

            switch (ext) {
                case 'json': {
                    const manifest = parseNitroAtlasManifest(
                        JSON.parse(new TextDecoder().decode(responseData)),
                    );
                    const collectionName = manifest.collection ?? manifest.library;
                    if (this._collections.has(collectionName)) {
                        this.rememberManifest(url, collectionName);
                        break;
                    }
                    let loading = this._libraryPromises.get(
                        manifest.collection ?? manifest.library,
                    );
                    if (!loading) {
                        loading = this.processAtlasManifest(manifest, url).finally(() =>
                            this._libraryPromises.delete(
                                manifest.collection ?? manifest.library,
                            ),
                        );
                        this._libraryPromises.set(
                            manifest.collection ?? manifest.library,
                            loading,
                        );
                    }
                    await loading;
                    this.rememberManifest(url, collectionName);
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

    // Keep a large room's manifest burst out of the browser's network queue so
    // atlas images can start before every library's metadata has downloaded.
    // Hold the slot through body consumption, but never through image loading.
    private async fetchAssetBytes(
        url: string,
        manifest: boolean,
    ): Promise<ArrayBuffer | undefined> {
        if (manifest) {
            if (this._activeManifests >= 4)
                await new Promise<void>(resolve => this._manifestWaiters.push(resolve));
            else this._activeManifests++;
        }
        try {
            const response = await this.fetchWithRetry(url);
            return response ? await response.arrayBuffer() : undefined;
        } finally {
            if (manifest) {
                const next = this._manifestWaiters.shift();
                if (next) next();
                else this._activeManifests--;
            }
        }
    }

    private rememberManifest(url: string, collectionName: string): void {
        this._manifestCollections.delete(url);
        this._manifestCollections.set(url, collectionName);
        if (this._manifestCollections.size > MANIFEST_URL_LIMIT) {
            const oldest = this._manifestCollections.keys().next().value;
            if (oldest !== undefined) this._manifestCollections.delete(oldest);
        }
        this.getCollection(collectionName);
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

    // Cap fetch + decode work across libraries; a room with hundreds of libraries
    // must not decode hundreds of images into temporary CPU buffers at once.
    private async withImageSlot<T>(load: () => Promise<T>): Promise<T> {
        if (this._activeImages >= 8)
            await new Promise<void>(resolve => this._imageWaiters.push(resolve));
        else this._activeImages++;
        try {
            return await load();
        } finally {
            const next = this._imageWaiters.shift();
            if (next) next();
            else this._activeImages--;
        }
    }

    private loadAtlasImage(url: string, mime: string): Promise<Texture> {
        return this.withImageSlot(async () => {
            const response = await this.fetchWithRetry(url);
            if (!response) throw new Error(`Atlas download failed: ${url}`);
            return TextureUtils.createImageTexture(await response.arrayBuffer(), mime);
        });
    }

    private async processAtlasManifest(
        manifest: ReturnType<typeof parseNitroAtlasManifest>,
        url: string,
    ): Promise<void> {
        const data = mergeAtlasDocuments(manifest);
        const roots = new Map<string, Texture>();
        const sheets: Spritesheet[] = [];
        const textures: Record<string, Texture> = Object.create(null);
        let collection: GraphicAssetCollection | undefined;
        try {
            const base = new URL(
                url,
                typeof document === 'undefined' ? undefined : document.baseURI,
            );
            // Start independent atlas pages together, still bounded by loadAtlasImage.
            // Settle every allocation before cleanup, including late successes after
            // another page failed; Promise.all would leak those decoded bitmaps.
            const images = await Promise.allSettled(
                manifest.images.map(async path => {
                    roots.set(
                        path,
                        await this.loadAtlasImage(
                            new URL(path, base).href,
                            path.toLowerCase().endsWith('.webp')
                                ? 'image/webp'
                                : 'image/png',
                        ),
                    );
                }),
            );
            for (const result of images) {
                if (result.status === 'rejected') throw result.reason;
            }
            for (const document of manifest.documents) {
                const sheetData = document.spritesheet;
                if (!sheetData) continue;
                const root = roots.get(sheetData.meta.image!)!;
                for (const item of Object.values(sheetData.frames)) {
                    const { x, y, w, h } = item.frame;
                    if (
                        x + (item.rotated ? h : w) > root.source.pixelWidth ||
                        y + (item.rotated ? w : h) > root.source.pixelHeight
                    )
                        throw new Error('Atlas frame exceeds decoded image bounds');
                }
                const sheet = new Spritesheet(root, sheetData);
                sheets.push(sheet);
                await sheet.parse();
                for (const [name, texture] of Object.entries(sheet.textures)) {
                    const key = GraphicAssetCollection.removeFileExtension(name);
                    if (textures[key]) throw new Error(`Duplicate atlas frame: ${key}`);
                    textures[key] = texture;
                }
            }
            collection = new GraphicAssetCollection(
                data,
                undefined,
                textures,
                manifest.collection ?? manifest.library,
                [...roots.values()].map(texture => texture.source),
            );
            this.registerCollection(collection);
            // The collection owns sources + frames now; remove temporary full-image
            // views so their resize listeners cannot retain them for the session.
            for (const root of roots.values()) root.destroy(false);
        } catch (error) {
            if (collection) collection.unload();
            for (const sheet of sheets) {
                for (const texture of Object.values(sheet.textures))
                    if (!texture.destroyed) texture.destroy(false);
            }
            for (const root of roots.values()) {
                if (root.destroyed) continue;
                const source = root.source;
                const resource = (
                    source as unknown as { resource?: { close?: () => void } }
                ).resource;
                root.destroy(false);
                if (!source.destroyed) {
                    TextureUtils.destroySource(source);
                    resource?.close?.();
                }
            }
            throw error;
        }
    }
}
