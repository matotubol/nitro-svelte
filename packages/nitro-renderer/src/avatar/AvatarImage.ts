import type {
    AvatarBodyPartType,
    AvatarFigurePartType,
    ExtractedImage,
    IActiveActionData,
    IAnimationLayerData,
    IAvatarCanvas,
    IAvatarDataContainer,
    IAvatarEffectListener,
    IAvatarFigureContainer,
    IAvatarImage,
    IGraphicAsset,
    IPartColor,
    ISpriteDataContainer,
} from '@nitrodevco/nitro-api';
import {
    AvatarActionStateType,
    AvatarDirectionAngle,
    AvatarGeometryType,
    AvatarScaleType,
    AvatarSetType,
} from '@nitrodevco/nitro-api';
import type { Texture } from 'pixi.js';
import { Container } from 'pixi.js';

import { ActiveActionData } from './actions';
import type { AssetAliasCollection } from './alias';
import { AvatarFigureContainer } from './AvatarFigureContainer';
import type { AvatarImageBodyPartContainer } from './AvatarImageBodyPartContainer';
import type { AvatarStructure } from './AvatarStructure';
import { AvatarImageCache } from './cache';
import type { SharedFullImageCache } from './cache/SharedFullImageCache';
import type { EffectAssetDownloadManager } from './EffectAssetDownloadManager';
import type { AvatarRasterHost, AvatarTextureHandle } from './host/AvatarRasterHost';
import { ComposeTally } from './host/ComposeTally';
import { GetAvatarRasterHost } from './host/GetAvatarRasterHost';

// One assembled render pass: throwaway wrappers around cached body-part trees.
type ComposedAvatar = {
    container: Container;
    transientParts: AvatarImageBodyPartContainer[];
    isCachable: boolean;
};

export class AvatarImage implements IAvatarImage, IAvatarEffectListener {
    private static DEFAULT_ACTION: string = 'Default';
    // full-image LRU: composed walk/stand/effect frames kept per figure
    private static FULL_IMAGE_BUDGET: number = 5;

    protected _structure: AvatarStructure;
    protected _assets: AssetAliasCollection;
    private _host: AvatarRasterHost;
    private _effectManager: EffectAssetDownloadManager | undefined;
    private _effectListener: IAvatarEffectListener | undefined;
    protected _figure: IAvatarFigureContainer;
    protected _scale: AvatarScaleType;
    protected _cache: AvatarImageCache;
    protected _mainDirection: number;
    protected _headDirection: number;
    protected _actions: ActiveActionData[];
    protected _defaultAction: IActiveActionData;
    // handles carry refcounts: entries here and _image each own one reference
    protected _fullImageCache: Map<string, AvatarTextureHandle>;
    // optional L2 (manager-owned): identical figures share composed frames across avatars
    private _sharedCache: SharedFullImageCache | undefined;
    /*
     * Presence-derived probe: are every one of the current figure's libraries loaded
     * right now? Checked before a composed frame may enter either cache — a compose
     * with a failed or evicted library renders (better a partial avatar than none),
     * but publishing it would poison the figure|action|frame key for the session
     * (SharedFullImageCache.put is first-publisher-wins). No probe means "always".
     */
    private _figureReady: ((container: IAvatarFigureContainer) => boolean) | undefined;
    // pre-normalization scale: LargeScaledSmall renders differ from plain Small
    private _requestedScale: AvatarScaleType;
    protected _isCachedImage: boolean;
    protected _image: AvatarTextureHandle | undefined;
    protected _avatarSpriteData: IAvatarDataContainer | undefined = undefined;

    protected _mainAction: IActiveActionData;
    protected _disposed: boolean = false;
    protected _canvasOffsets: number[] = [];

    private _frameCounter: number = 0;
    private _directionOffset: number = 0;
    private _changes: boolean = true;
    private _sprites: ISpriteDataContainer[];
    private _isAnimating: boolean = false;
    private _animationHasResetOnToggle: boolean = false;
    private _actionsSorted: boolean = false;
    private _sortedActions: IActiveActionData[];
    private _lastActionsString: string;
    private _currentActionsString: string;
    private _useFullImageCache: boolean = false;
    private _effectIdInUse: number = -1;
    private _animationFrameCount: number = 0;
    private _cachedBodyParts: AvatarBodyPartType[] = [];
    private _cachedBodyPartsDirection: number = -1;
    private _cachedBodyPartsGeometryType: AvatarGeometryType =
        AvatarGeometryType.Vertical;
    private _cachedBodyPartsAvatarSet: AvatarSetType = AvatarSetType.Full;

    constructor(
        structure: AvatarStructure,
        assets: AssetAliasCollection,
        container: AvatarFigureContainer | undefined,
        scale: AvatarScaleType,
        effectManager: EffectAssetDownloadManager | undefined = undefined,
        effectListener: IAvatarEffectListener | undefined = undefined,
        host: AvatarRasterHost = GetAvatarRasterHost(),
        sharedCache: SharedFullImageCache | undefined = undefined,
        figureReady:
            ((container: IAvatarFigureContainer) => boolean) | undefined = undefined,
    ) {
        this._structure = structure;
        this._assets = assets;
        this._host = host;
        this._effectManager = effectManager;
        this._effectListener = effectListener;
        this._sharedCache = sharedCache;
        this._figureReady = figureReady;
        this._requestedScale = scale;

        if (!container)
            container = new AvatarFigureContainer(
                'hr-893-45.hd-180-2.ch-210-66.lg-270-82.sh-300-91.wa-2007-.ri-1-',
            );

        this._figure = container;

        const largeScaledSmall = scale === AvatarScaleType.LargeScaledSmall;

        this._scale = largeScaledSmall ? AvatarScaleType.Small : scale;
        this._cache = new AvatarImageCache(
            this._structure,
            this,
            this._assets,
            this._scale,
            largeScaledSmall,
            host,
        );

        this.setDirection(AvatarSetType.Full, 2);
        this._actions = [];
        this._defaultAction = new ActiveActionData(AvatarActionStateType.Stand);
        this._defaultAction.definition = this._structure.getActionDefinition(
            AvatarImage.DEFAULT_ACTION,
        );
        this.resetActions();
        this._fullImageCache = new Map();
        this._isCachedImage = false;
        this._image = undefined;
    }

    /**
     * Swaps in a new figure without throwing away the whole part cache. Only the body
     * parts whose figure parts actually changed are evicted, so a recolour repaints one
     * part instead of recompositing the avatar. Returns false when nothing changed.
     */
    public updateFigure(figure: IAvatarFigureContainer | string): boolean {
        if (this._disposed) return false;

        const next =
            typeof figure === 'string' ? new AvatarFigureContainer(figure) : figure;
        const current = this._figure;

        if (current && current.getFigureString() === next.getFigureString())
            return false;

        const changed = new Set<AvatarFigurePartType>();
        const partTypes = new Set<AvatarFigurePartType>([
            ...(current?.getPartTypeIds() ?? []),
            ...next.getPartTypeIds(),
        ]);

        for (const partType of partTypes) {
            if (
                !current ||
                current.getPartSetId(partType) !== next.getPartSetId(partType)
            ) {
                changed.add(partType);

                continue;
            }

            const before = current.getPartColorIds(partType);
            const after = next.getPartColorIds(partType);

            if (
                before.length !== after.length ||
                before.some((id, index) => id !== after[index])
            )
                changed.add(partType);
        }

        this._figure = next;

        // The full-image cache is keyed off the figure, so none of it survives.
        this.releaseFullImageCache();

        const action = this._mainAction ?? this._defaultAction;
        const geometryType =
            action?.definition?.geometryType ?? AvatarGeometryType.Vertical;
        const affected = this._structure.getBodyPartsForFigureParts(
            changed,
            AvatarSetType.Full,
            geometryType,
            action,
            this,
        );

        this._cache.invalidateBodyParts(affected ?? undefined);

        this._changes = true;

        return true;
    }

    public dispose(): void {
        if (this._disposed) return;

        this._disposed = true;
        // unpin from the singleton structure's dynamic-part registry (effect avatars)
        this._structure.removeDynamicItems(this);
        this._cache.dispose();
        this.releaseFullImageCache();
        this._image?.release();
        this._image = undefined;
    }

    public setDirection(setType: AvatarSetType, direction: number): void {
        direction = direction + this._directionOffset;

        if (direction < AvatarDirectionAngle.MIN_DIRECTION)
            direction = AvatarDirectionAngle.MAX_DIRECTION + (direction + 1);

        if (direction > AvatarDirectionAngle.MAX_DIRECTION)
            direction = direction - (AvatarDirectionAngle.MAX_DIRECTION + 1);

        if (this._structure.isMainAvatarSet(setType)) this._mainDirection = direction;

        if (setType === AvatarSetType.Head || setType === AvatarSetType.Full) {
            if (setType === AvatarSetType.Head && this.isHeadTurnPreventedByAction())
                direction = this._mainDirection;

            this._headDirection = direction;
        }

        this._cache.setDirection(setType, direction);
        this._changes = true;
    }

    public setDirectionAngle(setType: AvatarSetType, angle: number): void {
        this.setDirection(setType, Math.floor(angle / 45));
    }

    public getLayerData(sprite: ISpriteDataContainer): IAnimationLayerData | undefined {
        return this._structure.getBodyPartData(
            sprite.animation.id,
            this._frameCounter,
            sprite.id,
        );
    }

    public updateAnimationByFrames(frame: number = 1): void {
        this._frameCounter += frame;
        this._changes = true;
    }

    public resetAnimationFrameCounter(): void {
        this._frameCounter = 0;
        this._changes = true;
    }

    public getImage(
        setType: AvatarSetType,
        hightlight: boolean,
        _scale: number = 1,
        // a composed frame is whatever the host leased: an AtlasArena slot (a view onto
        // a shared page) for a canonical size, a TextureArena RenderTexture otherwise
    ): Texture | undefined {
        // `alive` is checked here for the same reason it is checked on the repaint-in-
        // place branch below: a lease can be one generation behind a device restart, and
        // its texture is then a retired corpse over a 1x1 stub source (AtlasArena/
        // TextureArena.invalidateAll -> TextureUtils.retireLostTexture). This was the one
        // read of `_image` without that check, and it is the read every NON-animating
        // holder takes — `FurnitureMannequinVisualization.getTexture` among them. Falling
        // through re-leases and recomposes on the live device instead of handing back a
        // dead frame that nothing will ever refresh.
        if (!this._changes && (!this._image || this._image.alive))
            return this._image?.texture;

        if (!this._mainAction?.definition) return undefined;

        if (!this._actionsSorted) this.endActionAppends();

        const cacheKey = this.getFullImageCacheKey();

        if (cacheKey) {
            const cached = this.getFullImage(cacheKey);

            if (cached) {
                this._changes = false;
                this.setCurrentImage(cached.retain(), true);

                return cached.texture;
            }

            // L2: another avatar with this figure may have composed the frame already
            if (this._sharedCache) {
                const sharedKey = this.getSharedImageKey(cacheKey);
                const shared = sharedKey
                    ? this._sharedCache.get(sharedKey, this._host)
                    : undefined;

                if (shared) {
                    this._changes = false;
                    this.cacheFullImage(cacheKey, shared.retain());
                    this.setCurrentImage(shared.retain(), true);

                    return shared.texture;
                }
            }
        }

        const avatarCanvas = this._structure.getCanvas(
            this._scale,
            this._mainAction.definition.geometryType,
        );

        if (!avatarCanvas) return undefined;

        // Repaint in place only when we own the texture exclusively at the right size.
        // Shared (cached) textures must keep their keyed content, so those lease fresh;
        // old leases release into the host's deferred reclaim, never out from under a sprite.
        let target = this._image;

        if (
            !target ||
            this._isCachedImage ||
            !target.alive ||
            target.texture.width !== avatarCanvas.width ||
            target.texture.height !== avatarCanvas.height
        ) {
            target = this._host.leaseFrame(avatarCanvas.width, avatarCanvas.height);

            this.setCurrentImage(target, false);
        }

        // both caches missed: this is a real compose — the H6 health metric
        ComposeTally.note();

        const composed = this.composeBodyParts(setType, avatarCanvas);

        try {
            this._host.render(composed.container, target.texture);

            this._changes = false;

            // a stable-keyed frame joins the cache directly: one render serves both.
            // never while a library is missing — the partial frame would poison the
            // key for every avatar sharing it (the shared cache keeps first writes)
            if (cacheKey && composed.isCachable && this.isFigureFullyLoaded()) {
                this.cacheFullImage(cacheKey, target.retain());

                // publish to the shared L2; entries are immutable from here on
                // (_isCachedImage forces any later repaint onto a fresh lease)
                if (this._sharedCache) {
                    const sharedKey = this.getSharedImageKey(cacheKey);

                    if (sharedKey)
                        this._sharedCache.put(sharedKey, target.retain(), this._host);
                }

                this._isCachedImage = true;
            }
        } finally {
            this.disposeComposed(composed);
        }

        return target.texture;
    }

    public async getCroppedImageAsync(
        setType: AvatarSetType,
        hightlight: boolean,
        _scale: number = 1,
    ): Promise<ExtractedImage | undefined> {
        // Flash downsamples the assembled head and sharpens it. Scaling the
        // individual parts drops different pixels in each layer.
        const reduction =
            setType === AvatarSetType.Head && _scale > 0 && _scale < 1
                ? _scale
                : undefined;
        const composed = this.composeCropped(
            setType,
            reduction === undefined ? _scale : 1,
        );

        if (!composed) return undefined;

        try {
            return await this._host.extract(composed.container, reduction);
        } finally {
            this.disposeComposed(composed);
        }
    }

    // assembles body parts back-to-front; canvas offsets apply for full-canvas renders only
    private composeBodyParts(
        setType: AvatarSetType,
        avatarCanvas: IAvatarCanvas | undefined,
    ): ComposedAvatar {
        const parts = this.getBodyParts(
            setType,
            this._mainAction.definition!.geometryType,
            this._mainDirection,
        );
        const container = new Container();
        const transientParts: AvatarImageBodyPartContainer[] = [];

        let isCachable = true;

        // a resample/render throw mid-compose must not strand the partial compose:
        // transient parts hold live arena leases, and the retry on the next paint
        // would strand another set per attempt
        try {
            for (let i = parts.length - 1; i >= 0; i--) {
                const part = this._cache.getImageContainer(
                    parts[i],
                    this._frameCounter,
                );

                if (!part || !part.image) continue;

                isCachable &&= part.isCacheable;

                if (!part.isCacheable) transientParts.push(part);

                const point = part.regPoint;

                if (avatarCanvas) {
                    point.x += avatarCanvas.offset.x + avatarCanvas.regPoint.x;
                    point.y += avatarCanvas.offset.y + avatarCanvas.regPoint.y;
                }

                const wrapper = new Container();

                wrapper.addChild(part.image);
                wrapper.position.set(Math.trunc(point.x), Math.trunc(point.y));

                container.addChild(wrapper);
            }
        } catch (error) {
            this.disposeComposed({ container, transientParts, isCachable });

            throw error;
        }

        if (this._avatarSpriteData?.colorTransform)
            container.filters = [this._avatarSpriteData.colorTransform];

        return { container, transientParts, isCachable };
    }

    private composeCropped(
        setType: AvatarSetType,
        scale: number,
    ): ComposedAvatar | undefined {
        if (!this._mainAction?.definition) return undefined;

        if (!this._actionsSorted) this.endActionAppends();

        if (
            !this._structure.getCanvas(
                this._scale,
                this._mainAction.definition.geometryType,
            )
        )
            return undefined;

        const composed = this.composeBodyParts(setType, undefined);

        if (Number.isFinite(scale) && scale > 0 && scale !== 1)
            composed.container.scale.set(scale);

        return composed;
    }

    private disposeComposed(composed: ComposedAvatar): void {
        for (const wrapper of composed.container.removeChildren()) {
            // detach the cached body-part tree before the wrapper dies
            wrapper.removeChildren();

            this._host.reclaimTree(wrapper);
        }

        for (const part of composed.transientParts) part.dispose();

        // shared filter (avatarSpriteData) must survive the container
        composed.container.filters = [];

        this._host.reclaimTree(composed.container);
    }

    public initActionAppends(): void {
        this._actions = [];
        this._actionsSorted = false;
        this._currentActionsString = '';
        this._useFullImageCache = false;
    }

    public endActionAppends(): void {
        const changed = this.sortActions();

        for (const action of this._sortedActions)
            if (
                action.type === AvatarActionStateType.Effect &&
                this._effectManager &&
                !this._effectManager.isAvatarEffectReady(action.actionParameter)
            )
                this._effectManager.downloadAvatarEffect(action.actionParameter, this);

        if (!changed) return;
        this.resetActions();
        this.setActionsToParts();
    }

    public appendAction(
        action: AvatarActionStateType,
        ..._args: (AvatarActionStateType | number)[]
    ): boolean {
        const state: AvatarActionStateType | number = _args[0];

        this._actionsSorted = false;

        switch (action) {
            case AvatarActionStateType.Posture: {
                switch (state) {
                    case AvatarActionStateType.Lay:
                        this.setDirection(
                            AvatarSetType.Full,
                            this._mainDirection === 0 ? 4 : 2,
                        );
                    // eslint-disable-next-line no-fallthrough
                    case AvatarActionStateType.Walk:
                        this._useFullImageCache = true;
                    // eslint-disable-next-line no-fallthrough
                    case AvatarActionStateType.Stand:
                        this._useFullImageCache = true;
                    // eslint-disable-next-line no-fallthrough
                    case AvatarActionStateType.Swim:
                    case AvatarActionStateType.Float:
                    case AvatarActionStateType.Sit:
                    case AvatarActionStateType.SnowwarRun:
                    case AvatarActionStateType.SnowwarDieFront:
                    case AvatarActionStateType.SnowwarDieBack:
                    case AvatarActionStateType.SnowwarPick:
                    case AvatarActionStateType.SnowwarThrow: {
                        this.addActionData(state);
                        break;
                    }
                }

                break;
            }
            case AvatarActionStateType.Gesture: {
                switch (state) {
                    case AvatarActionStateType.Angry:
                    case AvatarActionStateType.Sad:
                    case AvatarActionStateType.Smile:
                    case AvatarActionStateType.Surprised: {
                        this.addActionData(state);
                    }
                }

                break;
            }
            case AvatarActionStateType.Effect:
                if (
                    state === 33 ||
                    state === 34 ||
                    state === 35 ||
                    state === 36 ||
                    state === 38 ||
                    state === 39
                )
                    this._useFullImageCache = true;
            // eslint-disable-next-line no-fallthrough
            case AvatarActionStateType.Dance:
            case AvatarActionStateType.Talk:
            case AvatarActionStateType.Wave:
            case AvatarActionStateType.Sleep:
            case AvatarActionStateType.Sign:
            case AvatarActionStateType.Respect:
            case AvatarActionStateType.BlowAKiss:
            case AvatarActionStateType.Laugh:
            case AvatarActionStateType.Cry:
            case AvatarActionStateType.Idle:
            case AvatarActionStateType.SnowboardOllie:
            case AvatarActionStateType.Snowboard360:
            case AvatarActionStateType.RideJump:
                this.addActionData(action, state as unknown as number);
                break;
            case AvatarActionStateType.CarryObject:
            case AvatarActionStateType.UseObject: {
                const art = this._structure
                    .getActionDefinitionWithState(action)
                    ?.getParameterValue(String(state));
                const partId = Number(art);
                if (!art || !Number.isSafeInteger(partId) || partId <= 0) return false;

                this.addActionData(action, partId);
                break;
            }
        }

        return true;
    }

    public disposeInactiveActionCache(): void {
        this._cache.disposeInactiveActions();
    }

    public getTotalFrameCount(): number {
        const actions = this._sortedActions;

        let frameCount = this._animationFrameCount;

        for (const action of actions) {
            if (!action?.definition) continue;

            const animation = this._structure.animationManager.getAnimation(
                `${action.definition.state}.${action.actionParameter}`,
            );

            if (!animation) continue;

            frameCount = Math.max(
                frameCount,
                animation.frameCount(action.overridingAction),
            );
        }

        return frameCount;
    }

    public getFigure(): IAvatarFigureContainer {
        return this._figure;
    }

    public getScale(): AvatarScaleType {
        return this._scale;
    }

    public getPartColor(partType: AvatarFigurePartType): IPartColor | undefined {
        return this._structure.getPartColor(this._figure, partType);
    }

    public getSprites(): ISpriteDataContainer[] {
        return this._sprites;
    }

    public getCanvasOffsets(): number[] {
        return this._canvasOffsets;
    }

    public getAsset(name: string): IGraphicAsset | undefined {
        return this._assets.getAsset(name);
    }

    public getDirection(): number {
        return this._mainDirection;
    }

    public isAnimating(): boolean {
        return this._isAnimating || this._animationFrameCount > 1;
    }

    public isPlaceholder(): boolean {
        return false;
    }

    public forceActionUpdate(): void {
        this._lastActionsString = '';
    }

    public resetEffect(effect: number): void {
        if (this._disposed) return;

        if (effect === this._effectIdInUse) {
            // Frames drawn while a library was pending can contain ordinary shoes.
            this.releaseFullImageCache();
            this._cache.disposeInactiveActions(0);
            this.resetActions();
            this.setActionsToParts();

            this._animationHasResetOnToggle = true;
            this._changes = true;

            if (this._effectListener) this._effectListener.resetEffect(effect);
        }
    }

    public get animationHasResetOnToggle(): boolean {
        return this._animationHasResetOnToggle;
    }

    public get mainAction(): IActiveActionData {
        return this._mainAction;
    }

    public get avatarSpriteData(): IAvatarDataContainer | undefined {
        return this._avatarSpriteData;
    }

    public get disposed(): boolean {
        return this._disposed;
    }

    private isFigureFullyLoaded(): boolean {
        return this._figureReady ? this._figureReady(this._figure) : true;
    }

    // takes ownership of one reference on `next`; drops the reference held on the previous
    private setCurrentImage(next: AvatarTextureHandle, cached: boolean): void {
        const previous = this._image;

        this._image = next;
        this._isCachedImage = cached;

        previous?.release();
    }

    private getFullImage(key: string): AvatarTextureHandle | undefined {
        const handle = this._fullImageCache.get(key);

        if (!handle) return undefined;

        // device loss can kill cached leases; prune instead of serving a dead texture
        if (!handle.alive) {
            this._fullImageCache.delete(key);
            handle.release();

            return undefined;
        }

        this._fullImageCache.delete(key);
        this._fullImageCache.set(key, handle);

        return handle;
    }

    // takes ownership of one reference on `handle`
    private cacheFullImage(key: string, handle: AvatarTextureHandle): void {
        const existing = this._fullImageCache.get(key);

        if (existing) {
            this._fullImageCache.delete(key);
            existing.release();
        }

        this._fullImageCache.set(key, handle);

        while (this._fullImageCache.size > AvatarImage.FULL_IMAGE_BUDGET) {
            const oldestKey = this._fullImageCache.keys().next().value;

            if (oldestKey === undefined) break;

            this._fullImageCache.get(oldestKey)?.release();
            this._fullImageCache.delete(oldestKey);
        }
    }

    private releaseFullImageCache(): void {
        for (const handle of this._fullImageCache?.values() ?? []) handle.release();

        this._fullImageCache?.clear();
    }

    private resetActions(): boolean {
        this._animationHasResetOnToggle = false;
        this._isAnimating = false;
        this._sprites = [];
        this._avatarSpriteData = undefined;
        this._directionOffset = 0;
        this._structure.removeDynamicItems(this);
        this._mainAction = this._defaultAction;
        this._mainAction.definition = this._defaultAction.definition;
        this.resetBodyPartCache(this._defaultAction);
        return true;
    }

    private addActionData(
        stateType: AvatarActionStateType,
        parameter: number = -1,
    ): void {
        if (!this._actions) this._actions = [];

        for (const action of this._actions)
            if (action.type === stateType && action.actionParameter === parameter)
                return;

        this._actions.push(
            new ActiveActionData(stateType, parameter, this._frameCounter),
        );
    }

    private isHeadTurnPreventedByAction(): boolean {
        if (this._sortedActions)
            for (const action of this._sortedActions) {
                if (
                    !(
                        action.type === AvatarActionStateType.Sleep &&
                        this._mainAction.type !== AvatarActionStateType.Lay
                    ) &&
                    this._structure
                        .getActionDefinitionWithState(action.type)
                        ?.getPreventHeadTurn(action.actionParameter)
                )
                    return true;
            }

        return false;
    }

    private sortActions(): boolean {
        let effectActive: boolean = false;
        let effectChanged: boolean = false;
        let sorted: boolean = false;

        this._currentActionsString = '';
        this._sortedActions = this._structure.sortActions(this._actions);
        this._animationFrameCount = this._structure.maxFrames(this._sortedActions);

        if (!this._sortedActions) {
            this._canvasOffsets = [0, 0, 0];

            if (this._lastActionsString !== '') {
                sorted = true;

                this._lastActionsString = '';
            }
        } else {
            this._canvasOffsets = this._structure.getCanvasOffsets(
                this._sortedActions,
                this._scale,
                this._mainDirection,
            );

            for (const action of this._sortedActions) {
                this._currentActionsString =
                    this._currentActionsString + action.type + action.actionParameter;

                if (action.type === AvatarActionStateType.Effect) {
                    if (this._effectIdInUse !== action.actionParameter)
                        effectActive = true;

                    this._effectIdInUse = action.actionParameter;

                    effectChanged = true;
                }
            }

            if (!effectChanged) {
                if (this._effectIdInUse > -1) effectActive = true;

                this._effectIdInUse = -1;
            }

            // effect toggles flush stale part renders; disposal defers inside the host
            if (effectActive) this._cache.disposeInactiveActions(0);

            if (this._lastActionsString !== this._currentActionsString) {
                sorted = true;

                this._lastActionsString = this._currentActionsString;
            }
        }

        this._actionsSorted = true;

        return sorted;
    }

    private setActionsToParts(): void {
        const time: number = this._host.now();
        const actionTypes: AvatarActionStateType[] = [];

        for (const action of this._sortedActions) actionTypes.push(action.type);

        for (const action of this._sortedActions) {
            if (!action?.definition?.isAnimation) continue;

            const animation = this._structure.getAnimation(
                action.definition.state + '.' + action.actionParameter,
            );

            if (animation?.hasOverriddenActions())
                for (const overrideActionType of animation.overriddenActionNames())
                    if (actionTypes.indexOf(overrideActionType) >= 0)
                        action.overridingAction =
                            animation.overridingAction(overrideActionType);

            if (animation && animation.resetOnToggle)
                this._animationHasResetOnToggle = true;
        }

        for (const action of this._sortedActions) {
            if (!action?.definition) continue;

            if (action.definition.isAnimation && action.actionParameter === undefined)
                action.actionParameter = 1;

            this.setActionToParts(action, time);

            if (!action.definition.isAnimation) continue;

            this._isAnimating = action.definition.isAnimated(action.actionParameter);

            const animation = this._structure.getAnimation(
                action.definition.state + '.' + action.actionParameter,
            );

            if (!animation) continue;

            this._sprites = this._sprites.concat(animation.spriteData);

            if (animation.directionData)
                this._directionOffset = animation.directionData.offset;

            if (animation.avatarData) this._avatarSpriteData = animation.avatarData;
        }
    }

    private setActionToParts(action: IActiveActionData, time: number): void {
        if (!action?.definition?.assetPartDefinition) return;

        if (action.definition.isMain) {
            this._mainAction = action;
            this._cache.setGeometryType(action.definition.geometryType);
        }

        this._cache.setAction(action, time);
        this._changes = true;
    }

    private resetBodyPartCache(action: IActiveActionData): void {
        if (!action?.definition?.assetPartDefinition) return;

        if (action.definition.isMain) {
            this._mainAction = action;
            this._cache.setGeometryType(action.definition.geometryType);
        }

        this._cache.resetBodyPartCache(action);
        this._changes = true;
    }

    private getBodyParts(
        setType: AvatarSetType,
        geometryType: AvatarGeometryType,
        direction: number,
    ): AvatarBodyPartType[] {
        if (
            setType !== this._cachedBodyPartsAvatarSet ||
            geometryType !== this._cachedBodyPartsGeometryType ||
            direction !== this._cachedBodyPartsDirection
        ) {
            this._cachedBodyPartsDirection = direction;
            this._cachedBodyPartsGeometryType = geometryType;
            this._cachedBodyPartsAvatarSet = setType;
            this._cachedBodyParts = this._structure.getBodyParts(
                setType,
                geometryType,
                direction,
            );
        }

        return this._cachedBodyParts;
    }

    // only figure-deterministic frames may cross avatars: effects bring per-avatar
    // dynamic parts and color transforms, so effect frames stay per-instance
    private getSharedImageKey(cacheKey: string): string | undefined {
        if (this._effectIdInUse > -1 || this._avatarSpriteData) return undefined;

        return `${this._figure.getFigureString()}|${this._requestedScale}|${cacheKey}`;
    }

    private getFullImageCacheKey(): string | undefined {
        if (!this._useFullImageCache) return undefined;

        if (
            this._sortedActions.length === 1 &&
            this._mainDirection === this._headDirection
        ) {
            return `${this._mainDirection}${this._currentActionsString}${this._frameCounter % 4}`;
        }

        if (this._sortedActions.length === 2)
            for (const action of this._sortedActions) {
                if (
                    action.type === AvatarActionStateType.Effect &&
                    (action.actionParameter === 33 ||
                        action.actionParameter === 34 ||
                        action.actionParameter === 35 ||
                        action.actionParameter === 36)
                )
                    return `${this._mainDirection}${this._currentActionsString}0`;

                if (
                    action.type === AvatarActionStateType.Effect &&
                    (action.actionParameter === 38 || action.actionParameter === 39)
                )
                    return `${this._mainDirection}_${this._headDirection}${this._currentActionsString}${this._frameCounter % 11}`;
            }

        return undefined;
    }
}
