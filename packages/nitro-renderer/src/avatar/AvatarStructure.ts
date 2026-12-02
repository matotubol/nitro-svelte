import { AvatarBodyPartType, AvatarDirectionAngle, AvatarGenderType, AvatarGeometryType, AvatarScaleType, AvatarSetType, type IActionDefinition, type IActiveActionData, IAnimation, IAnimationLayerData, type IAssetAnimation, IAssetAvatarAnimation, IAssetAvatarBodyPartItem, type IAssetAvatarGeometryConfig, IAssetAvatarPartSetItem, IAssetAvatarPartSets, IAvatarCanvas, type IAvatarFigureContainer, type IAvatarImage, IAvatarStructure, type IFigureData, type IFigurePartSet, type IPartColor, type IStructureData } from '@nitrodevco/nitro-api';
import { AvatarFigurePartType } from '@nitrodevco/nitro-api';
import type { Point } from 'pixi.js';

import type { ActionDefinition } from './actions';
import { AvatarActionManager } from './actions';
import { AnimationManager } from './animation';
import { AvatarImagePartContainer } from './AvatarImagePartContainer';
import { AvatarModelGeometry } from './geometry';
import { AnimationAction, AvatarAnimationData, FigureSetData, PartSetsData } from './structure';

// [0, 1, ..., size-1]; shared across part containers, which never mutate their frames
const FRAME_SEQUENCES = new Map<number, number[]>();

const frameSequence = (size: number): number[] => {
    let sequence = FRAME_SEQUENCES.get(size);

    if (!sequence) {
        sequence = [];

        for (let index = 0; index < size; index++) sequence.push(index);

        FRAME_SEQUENCES.set(size, sequence);
    }

    return sequence;
};

const SINGLE_FRAME = frameSequence(1);

export class AvatarStructure implements IAvatarStructure {
    private _geometry: AvatarModelGeometry | undefined = undefined;
    private _figureData: FigureSetData = new FigureSetData();
    private _partSetsData: PartSetsData = new PartSetsData();
    private _animationData: AvatarAnimationData = new AvatarAnimationData();
    private _animationManager: AnimationManager = new AnimationManager();
    private _actionManager: AvatarActionManager = new AvatarActionManager();
    private _mandatorySetTypeIds: Map<AvatarGenderType, Record<number, AvatarFigurePartType[]>> = new Map();
    // legacy quirk: never assigned (the old init hook that set it from the action manager
    // was lost in the port), so the default-action fallback inside getParts never fires
    private _defaultAction: IActionDefinition | undefined = undefined;

    public initGeometry(data: IAssetAvatarGeometryConfig): void {
        this._geometry = new AvatarModelGeometry(data);
    }

    public initPartSets(data: IAssetAvatarPartSets): boolean {
        if (this._partSetsData && this._partSetsData.parse(data)) {
            const right = this._partSetsData.getPartDefinition('ri');
            const left = this._partSetsData.getPartDefinition('li');

            if (right) right.appendToFigure = true;
            if (left) left.appendToFigure = true;

            return true;
        }

        return false;
    }

    public initAnimation(data: IAssetAvatarAnimation[]): boolean {
        return this._animationData.parse(data);
    }

    public initFigureData(data: IFigureData): boolean {
        return this._figureData.parse(data);
    }

    public injectFigureData(data: IFigureData): void {
        this._figureData.injectJSON(data);
        this._mandatorySetTypeIds.clear();
    }

    public registerAnimations(data: IAssetAnimation[]): void {
        this._animationManager.registerAnimations(this, data);
    }

    public getPartColor(container: IAvatarFigureContainer, partType: AvatarFigurePartType, layerId: number = 0): IPartColor | undefined {
        const colorIds = container.getPartColorIds(partType);

        // legacy quirk: `<` not `<=`, so layerId === length reads an undefined color id
        if (!colorIds || colorIds.length < layerId) return undefined;

        const figureDataSetType = this._figureData.getSetType(partType);

        if (!figureDataSetType) return undefined;

        return this._figureData.getPalette(figureDataSetType.paletteId)?.getColor(colorIds[layerId]);
    }

    public getBodyPartData(animation: string, frameCount: number, spriteId: string): IAnimationLayerData | undefined {
        return this._animationManager.getLayerData(animation, frameCount, spriteId);
    }

    public getAnimation(name: string): IAnimation | undefined {
        return this._animationManager.getAnimation(name);
    }

    public getActionDefinition(id: string): ActionDefinition | undefined {
        return this._actionManager.getActionDefinition(id);
    }

    public getActionDefinitionWithState(state: string): ActionDefinition | undefined {
        return this._actionManager.getActionDefinitionWithState(state);
    }

    public isMainAvatarSet(id: AvatarSetType): boolean {
        return this._geometry?.isMainAvatarSet(id) ?? false;
    }

    public sortActions(actions: IActiveActionData[]): IActiveActionData[] {
        return this._actionManager.sortActions(actions);
    }

    public maxFrames(actions: IActiveActionData[]): number {
        let count = 0;

        for (const action of actions) {
            if (!action.definition) continue;

            count = Math.max(count, this._animationData.getFrameCount(action.definition));
        }

        return count;
    }

    public getMandatorySetTypeIds(gender: AvatarGenderType, clubLevel: number): AvatarFigurePartType[] {
        let byLevel = this._mandatorySetTypeIds.get(gender);

        if (!byLevel) {
            byLevel = {};

            this._mandatorySetTypeIds.set(gender, byLevel);
        }

        let value = byLevel[clubLevel];

        if (value === undefined) {
            value = this._figureData.getMandatorySetTypeIds(gender, clubLevel);

            byLevel[clubLevel] = value;
        }

        return value;
    }

    public getDefaultPartSet(partType: AvatarFigurePartType, gender: AvatarGenderType): IFigurePartSet | undefined {
        return this._figureData.getDefaultPartSet(partType, gender);
    }

    public getCanvasOffsets(actions: IActiveActionData[], size: AvatarScaleType, direction: number): number[] {
        return this._actionManager.getCanvasOffsets(actions, size, direction);
    }

    public getCanvas(scaleType: AvatarScaleType, geometryType: AvatarGeometryType): IAvatarCanvas | undefined {
        return this._geometry?.getCanvas(scaleType, geometryType);
    }

    public removeDynamicItems(avatar: IAvatarImage): void {
        this._geometry?.removeDynamicItems(avatar);
    }

    public getActiveBodyPartIds(activeAction: IActiveActionData, avatar: IAvatarImage): AvatarBodyPartType[] {
        if (!activeAction?.definition || !this._geometry) return [];

        const partIds: AvatarBodyPartType[] = [];
        const geometryType = activeAction.definition.geometryType;

        if (activeAction.definition.isAnimation) {
            const animation = this._animationManager.getAnimation(`${activeAction.definition.state}.${activeAction.actionParameter}`);

            if (animation) {
                if (animation.hasAddData()) {
                    for (const add of animation.addData) {
                        if (!add.align) continue;

                        const bodyPart = this._geometry.getBodyPart(geometryType, add.align);

                        if (!bodyPart) continue;

                        // effect adds mount as dynamic geometry items plus appendable part definitions
                        bodyPart.addPart({
                            id: add.id as AvatarFigurePartType,
                            x: 0,
                            y: 0,
                            z: 0,
                            radius: 0.01,
                            nx: 0,
                            ny: 0,
                            nz: -1,
                            double: true,
                        } satisfies IAssetAvatarBodyPartItem, avatar);

                        const partDefinition = this._partSetsData.addPartDefinition({ setType: add.id as AvatarFigurePartType } satisfies IAssetAvatarPartSetItem);

                        partDefinition.appendToFigure = true;

                        if (add.base === '') partDefinition.staticId = 1;

                        if (partIds.indexOf(bodyPart.id) === -1) partIds.push(bodyPart.id);
                    }
                }

                for (const partId of animation.getAnimatedBodyPartIds(0, activeAction.overridingAction)) {
                    const bodyPart = this._geometry.getBodyPart(geometryType, partId);

                    if (bodyPart && (partIds.indexOf(bodyPart.id) === -1)) partIds.push(bodyPart.id);
                }
            }
        } else {
            for (const partId of this._partSetsData.getActiveParts(activeAction.definition)) {
                const bodyPart = this._geometry.getBodyPartOfItem(geometryType, partId, avatar);

                if (bodyPart && (partIds.indexOf(bodyPart.id) === -1)) partIds.push(bodyPart.id);
            }
        }

        return partIds;
    }

    public getBodyPartsUnordered(setType: AvatarSetType): AvatarBodyPartType[] {
        return this._geometry?.getBodyPartIdsInAvatarSet(setType) ?? [];
    }

    public getBodyParts(setType: AvatarSetType, geometryType: AvatarGeometryType, direction: number): AvatarBodyPartType[] {
        return this._geometry?.getBodyPartsAtAngle(setType, AvatarDirectionAngle.DIRECTION_TO_ANGLE[direction], geometryType) ?? [];
    }

    /**
     * Body parts whose geometry consumes any of the given figure part types, checked
     * across every direction so the answer is safe to cache against. Returns undefined
     * when it cannot be determined, meaning callers must invalidate everything.
     */
    public getBodyPartsForFigureParts(partTypes: Set<AvatarFigurePartType>, setType: AvatarSetType, geometryType: AvatarGeometryType, activeAction: IActiveActionData, avatar: IAvatarImage): AvatarBodyPartType[] | undefined {
        if (!this._geometry || !activeAction?.definition || !partTypes.size) return undefined;

        const activeParts = this._partSetsData.getActiveParts(activeAction.definition);
        const affected = new Set<AvatarBodyPartType>();

        for (const bodyPartId of this.getBodyPartsUnordered(setType)) {
            for (let direction = 0; direction < 8; direction++) {
                const required = this._geometry.getParts(geometryType, bodyPartId, direction, activeParts, avatar);

                if (!required?.some(partType => partTypes.has(partType))) continue;

                affected.add(bodyPartId);

                break;
            }
        }

        return Array.from(affected);
    }

    public getFrameBodyPartOffset(activeAction: IActiveActionData, direction: number, frame: number, bodyPartId: AvatarBodyPartType): Point {
        if (activeAction.definition) return this._animationData.getAction(activeAction.definition)?.getFrameBodyPartOffset(direction, frame, bodyPartId) ?? AnimationAction.DEFAULT_OFFSET;

        return AnimationAction.DEFAULT_OFFSET;
    }

    // Resolves one body part of a figure into its ordered draw list. Two stages:
    // collect the figure's part containers per part type, then emit them in the
    // geometry's nearest-first part order, appending action-mounted items (carry,
    // effect adds) that have no figure backing.
    public getParts(setType: AvatarBodyPartType, container: IAvatarFigureContainer, activeAction: IActiveActionData, geometryType: AvatarGeometryType, direction: number, removes: string[], avatar: IAvatarImage, layerItems: Map<AvatarFigurePartType, number | string> = new Map()): AvatarImagePartContainer[] {
        if (!activeAction?.definition || !this._geometry) return [];

        // aliases the parsed ActivePartSet shared across avatars — copy-on-write below
        let activeParts = this._partSetsData.getActiveParts(activeAction.definition);
        const animationAction = this._animationData.getAction(activeAction.definition);

        let animation: IAnimation | undefined = undefined;
        let defaultFrames: number[] = SINGLE_FRAME;

        if (activeAction.definition.isAnimation) {
            animation = this._animationManager.getAnimation(`${activeAction.definition.state}.${activeAction.actionParameter}`);

            if (animation) {
                defaultFrames = frameSequence(animation.frameCount(activeAction.overridingAction));

                for (const bodyPartId of animation.getAnimatedBodyPartIds(0, activeAction.overridingAction)) {
                    if (bodyPartId !== setType) continue;

                    const dynamicParts = this._geometry.getBodyPart(geometryType, bodyPartId)?.getDynamicParts(avatar);

                    // per-avatar effect-add parts activate for this resolve only
                    if (dynamicParts?.length) activeParts = [...activeParts, ...dynamicParts.map(item => item.id)];
                }
            }
        }

        const requiredPartTypes = this._geometry.getParts(geometryType, setType, direction, activeParts, avatar);
        const requiredSet = new Set<string>(requiredPartTypes);
        const activeSet = new Set<string>(activeParts);
        const hiddenTypes = new Set<string>(removes);

        // stage 1: figure part containers bucketed by part type, in figure order
        const byPartType = new Map<AvatarFigurePartType, AvatarImagePartContainer[]>();

        for (const figurePartType of container.getPartTypeIds()) {
            // legacy quirk: truthy check — a layer item with base 0 does not suppress the figure part
            if (layerItems && layerItems.get(figurePartType)) continue;

            const partSetType = this._figureData.getSetType(figurePartType);

            if (!partSetType) continue;

            const partSetId = container.getPartSetId(figurePartType);
            const partColorIds = container.getPartColorIds(figurePartType);
            const palette = this._figureData.getPalette(partSetType.paletteId);
            const partSet = partSetType.getPartSet(partSetId);

            if (!palette || !partSet) continue;

            for (const hidden of partSet.hiddenLayers) hiddenTypes.add(hidden);

            for (const part of partSet.parts) {
                if (!requiredSet.has(part.type)) continue;

                const animationFrames = animationAction?.getPart(part.type)?.frames ?? defaultFrames;

                let actionDefinition = activeAction.definition;

                if (!activeSet.has(part.type) && this._defaultAction) actionDefinition = this._defaultAction;

                const flippedPartType = this._partSetsData.getPartDefinition(part.type)?.flippedSetType || part.type;

                let partColor: IPartColor | undefined = undefined;

                if (partColorIds && (partColorIds.length > (part.colorLayerIndex - 1))) partColor = palette.getColor(partColorIds[(part.colorLayerIndex - 1)]);

                let bucket = byPartType.get(part.type);

                if (!bucket) {
                    bucket = [];

                    byPartType.set(part.type, bucket);
                }

                bucket.push(new AvatarImagePartContainer(setType, part.type, part.id, partColor, animationFrames, actionDefinition, (part.colorLayerIndex > 0), part.paletteMap, flippedPartType));
            }
        }

        // stage 2: emit nearest-first; layer items and appendable action parts fill the gaps
        const partContainers: AvatarImagePartContainer[] = [];

        for (const partType of requiredPartTypes) {
            const layerItemId = layerItems.get(partType);
            const bucket = byPartType.get(partType);

            let partColor: IPartColor | undefined = undefined;

            if (bucket?.length) {
                if (layerItemId) {
                    // legacy quirk: the layer-item container inherits the LAST matching figure color
                    partColor = bucket[bucket.length - 1].color;
                } else {
                    if (!hiddenTypes.has(partType)) for (const partContainer of bucket) partContainers.push(partContainer);

                    continue;
                }
            }

            if (layerItemId) {
                partContainers.push(new AvatarImagePartContainer(setType, partType, layerItemId ?? 0, partColor, animationAction?.getPart(partType)?.frames ?? defaultFrames, activeAction.definition, !!partColor, -1, partType, false, 1));
            } else if (activeSet.has(partType)) {
                const bodyPart = this._geometry.getBodyPartOfItem(geometryType, partType, avatar);

                if (bodyPart && (setType !== bodyPart.id)) continue;

                const partDefinition = this._partSetsData.getPartDefinition(partType);

                if (!partDefinition || !partDefinition.appendToFigure) continue;

                let isBlended = false;
                let blend = 1;
                let partId = 1;

                if (activeAction.actionParameter !== undefined) partId = activeAction.actionParameter;

                if (partDefinition.hasStaticId()) partId = partDefinition.staticId;

                if (animation) {
                    const addData = animation.getAddData(partType);

                    if (addData) {
                        isBlended = addData.isBlended;
                        blend = addData.blend;
                    }
                }

                partContainers.push(new AvatarImagePartContainer(setType, partType, partId, undefined, animationAction?.getPart(partType)?.frames ?? defaultFrames, activeAction.definition, false, -1, partType, isBlended, blend));
            }
        }

        return partContainers;
    }

    public getItemIds(): string[] {
        const definition = this._actionManager.getActionDefinition('CarryItem');

        if (!definition) return [];

        return definition.params.values().toArray();
    }

    public get actionManager(): AvatarActionManager {
        return this._actionManager;
    }

    public get figureData(): IStructureData {
        return this._figureData;
    }

    public get partData(): PartSetsData {
        return this._partSetsData;
    }

    public get animationManager(): AnimationManager {
        return this._animationManager;
    }
}
