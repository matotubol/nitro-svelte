import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { AvatarActionStateType, AvatarBodyPartType, AvatarFigurePartType, IActiveActionData, IAssetAnimation, IAvatarImage, IFigureData } from '@nitrodevco/nitro-api';
import { AvatarGenderType, AvatarGeometryType, AvatarScaleType, AvatarSetType } from '@nitrodevco/nitro-api';

import { ActiveActionData } from '../../avatar/actions/ActiveActionData';
import { AvatarFigureContainer } from '../../avatar/AvatarFigureContainer';
import type { AvatarImagePartContainer } from '../../avatar/AvatarImagePartContainer';
import { AvatarStructure } from '../../avatar/AvatarStructure';
import { HabboAvatarActions } from '../../avatar/data/HabboAvatarActions';
import { HabboAvatarActionsDefault } from '../../avatar/data/HabboAvatarActionsDefault';
import { HabboAvatarAnimations } from '../../avatar/data/HabboAvatarAnimations';
import { HabboAvatarFigureDataDefault } from '../../avatar/data/HabboAvatarFigureDataDefault';
import { HabboAvatarGeometry } from '../../avatar/data/HabboAvatarGeometry';
import { HabboAvatarPartSets } from '../../avatar/data/HabboAvatarPartSets';

// Golden corpus for the pure-CPU avatar resolution layer: shipped geometry/partset/
// action/animation data + a synthetic figuredata + synthetic effect animations, driven
// through the same call sequence AvatarImage/AvatarImageCache use. Scenario order is
// part of the contract — the legacy pipeline mutates shared structure state (active
// part sets, dynamic geometry parts, added part definitions) and later scenarios
// deliberately freeze that cross-contamination.

const fixture = (name: string): unknown => JSON.parse(readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), 'utf8'));

const FIGURE_DATA = fixture('avatar-figuredata.json') as IFigureData;
const EFFECT_ANIMATIONS = fixture('avatar-effect-animations.json') as IAssetAnimation[];

const FIG_MALE = 'hd-180-1.hr-100-40.ch-210-61.lg-270-62.sh-300-61.ha-1002-92.wa-2007-.ca-1801-61-62';
const FIG_FEMALE = 'hd-600-2.hr-500-45.ch-665-92.lg-700-100.sh-730-61';
const FIG_HIDDEN = 'hd-180-1.hr-100-40.ch-267-61.lg-270-62.sh-300-61.ha-1013-92';
const FIG_DUAL = 'hd-180-1.hr-828-40.ch-3030-61-92.lg-275-100';
const FIG_SWIM = 'hd-180-1.bds-10001-61';

const ALL8 = [0, 1, 2, 3, 4, 5, 6, 7];

interface ActionSpec { state: string; param?: number }
interface ScenarioSpec {
    name: string;
    figure: string;
    actions: ActionSpec[];
    directions: number[];
    frames: number[];
}

const a = (state: string, param?: number): ActionSpec => (param === undefined ? { state } : { state, param });

const SCENARIOS: ScenarioSpec[] = [
    { name: 'stand-male-full', figure: FIG_MALE, actions: [a('std')], directions: ALL8, frames: [0, 1, 2, 3] },
    { name: 'sit-wave', figure: FIG_MALE, actions: [a('sit'), a('wave')], directions: ALL8, frames: [0, 1, 2, 3] },
    { name: 'carry-item', figure: FIG_MALE, actions: [a('std'), a('cri', 3)], directions: ALL8, frames: [0, 1] },
    { name: 'use-item', figure: FIG_MALE, actions: [a('std'), a('usei', 1)], directions: [0, 2, 4, 7], frames: [0, 1] },
    { name: 'lay', figure: FIG_MALE, actions: [a('lay')], directions: [0, 2, 4], frames: [0] },
    { name: 'walk-wave', figure: FIG_MALE, actions: [a('mv'), a('wave')], directions: ALL8, frames: [0, 1, 2, 3] },
    { name: 'stand-female', figure: FIG_FEMALE, actions: [a('std')], directions: [0, 2, 4, 7], frames: [0] },
    { name: 'hidden-layers', figure: FIG_HIDDEN, actions: [a('std')], directions: [0, 2, 4, 7], frames: [0] },
    { name: 'dual-color', figure: FIG_DUAL, actions: [a('std')], directions: [0, 2, 4, 7], frames: [0] },
    { name: 'swim', figure: FIG_SWIM, actions: [a('swim')], directions: [0, 2, 4, 7], frames: [0, 1] },
    { name: 'dance', figure: FIG_MALE, actions: [a('std'), a('dance', 1)], directions: [0, 2, 4, 7], frames: [0, 1, 2, 3, 4] },
    { name: 'effect-adds', figure: FIG_MALE, actions: [a('std'), a('fx', 101)], directions: [0, 2, 4, 7], frames: [0, 1, 2] },
    { name: 'effect-sit-override', figure: FIG_MALE, actions: [a('sit'), a('fx', 101)], directions: [0, 2], frames: [0, 1] },
    { name: 'effect-plain', figure: FIG_MALE, actions: [a('std'), a('fx', 160)], directions: [0, 2], frames: [0, 1] },
    { name: 'lay-prevents-effect', figure: FIG_MALE, actions: [a('lay'), a('fx', 101)], directions: [0, 2], frames: [0] },
    // repeats carry-item AFTER the effect scenarios: freezes any shared-state fallout
    { name: 'carry-after-effect', figure: FIG_MALE, actions: [a('std'), a('cri', 3)], directions: ALL8, frames: [0, 1] },
    { name: 'sign', figure: FIG_MALE, actions: [a('std'), a('sign', 1)], directions: [2, 4], frames: [0] },
    { name: 'invalid-figure', figure: 'hd-99000-1.zz-1-61.hr-100', actions: [a('std')], directions: [0, 2], frames: [0] },
    { name: 'placeholder-default', figure: 'hd-99999-99999', actions: [a('std')], directions: [0, 2], frames: [0] },
    { name: 'nan-color-tail', figure: 'hd-180-1.wa-2007-', actions: [a('std')], directions: [2], frames: [0] },
];

export const buildStructure = (): AvatarStructure => {
    const structure = new AvatarStructure();

    structure.initGeometry(HabboAvatarGeometry);
    structure.initPartSets(HabboAvatarPartSets);
    structure.actionManager.updateActions(HabboAvatarActionsDefault);
    structure.actionManager.updateActions(HabboAvatarActions);
    structure.initAnimation(HabboAvatarAnimations);
    structure.initFigureData(HabboAvatarFigureDataDefault);
    structure.injectFigureData(FIGURE_DATA);
    structure.registerAnimations(EFFECT_ANIMATIONS);

    return structure;
};

const num = (value: number | undefined): number | string | null => {
    if (value === undefined) return null;
    if (Number.isNaN(value)) return 'NaN';

    return value;
};

const dumpPartContainer = (c: AvatarImagePartContainer, frames: number[]): unknown => ({
    bodyPart: c.bodyPartId,
    partType: c.partType,
    partId: c.partId ?? null,
    color: c.color ? { id: c.color.id, rgb: c.color.rgb } : null,
    colorable: c.isColorable,
    paletteMapId: c.paletteMapId,
    flipped: c.flippedPartType ?? null,
    blendable: c.isBlendable,
    actionState: c.action?.state ?? null,
    actionApd: c.action?.assetPartDefinition ?? null,
    frames: frames.map(frame => {
        const definition = c.getFrameDefinition(frame);

        return {
            index: c.getFrameIndex(frame),
            key: c.getCacheableKey(frame),
            def: definition ? { number: definition.number, apd: definition.assetPartDefinition } : null,
        };
    }),
});

const dumpScenario = (structure: AvatarStructure, spec: ScenarioSpec): unknown => {
    const avatar = { corpusTag: spec.name } as unknown as IAvatarImage;
    const container = new AvatarFigureContainer(spec.figure);

    structure.removeDynamicItems(avatar);

    const defaultAction = new ActiveActionData('std' as AvatarActionStateType);

    defaultAction.definition = structure.getActionDefinition('Default');

    const appended = spec.actions.map(action => new ActiveActionData(action.state as AvatarActionStateType, action.param ?? -1, 0));
    const sorted = structure.sortActions(appended);

    // mirror AvatarImage.setActionsToParts override wiring exactly
    const actionTypes = sorted.map(action => action.type);

    for (const action of sorted) {
        if (!action?.definition?.isAnimation) continue;

        const animation = structure.getAnimation(`${action.definition.state}.${action.actionParameter}`);

        if (animation?.hasOverriddenActions()) {
            for (const overrideType of animation.overriddenActionNames()) {
                if (actionTypes.indexOf(overrideType) >= 0) action.overridingAction = animation.overridingAction(overrideType) ?? '';
            }
        }
    }

    const mainAction = sorted.find(action => action.definition?.isMain) ?? defaultAction;
    const geometryType = mainAction.definition?.geometryType ?? AvatarGeometryType.Vertical;

    // mirror the cache: every body part starts on the default action, sorted actions
    // then claim their active body parts in order (last writer wins)
    const governing = new Map<AvatarBodyPartType, IActiveActionData>();

    for (const bodyPart of structure.getBodyPartsUnordered(AvatarSetType.Full)) governing.set(bodyPart, defaultAction);

    const activeBodyParts: Record<string, string[]> = {};

    for (const action of sorted) {
        const bodyParts = structure.getActiveBodyPartIds(action, avatar);

        activeBodyParts[`${action.type}.${action.actionParameter}`] = bodyParts.slice();

        for (const bodyPart of bodyParts) governing.set(bodyPart, action);
    }

    const partColors: Record<string, unknown> = {};

    for (const partType of container.getPartTypeIds()) {
        for (const layer of [0, 1]) {
            const color = structure.getPartColor(container, partType, layer);

            partColors[`${partType}.${layer}`] = color ? { id: color.id, rgb: color.rgb } : null;
        }
    }

    const animations: Record<string, unknown> = {};

    for (const action of sorted) {
        if (!action.definition?.isAnimation) continue;

        const animation = structure.getAnimation(`${action.definition.state}.${action.actionParameter}`);

        if (!animation) {
            animations[`${action.definition.state}.${action.actionParameter}`] = null;

            continue;
        }

        animations[`${action.definition.state}.${action.actionParameter}`] = {
            frameCount: animation.frameCount(action.overridingAction),
            baseFrameCount: animation.frameCount(),
            overrides: animation.overriddenActionNames().map(name => [name, animation.overridingAction(name)]),
            directionOffset: animation.directionData?.offset ?? null,
            hasAvatarData: animation.hasAvatarData(),
            removeData: animation.removeData.slice(),
            addData: animation.addData.map(add => ({ id: add.id, align: add.align ?? null, base: add.base, ink: add.ink, blend: add.blend, isBlended: add.isBlended })),
            sprites: animation.spriteData.map(sprite => ({
                id: sprite.id,
                ink: sprite.ink,
                member: sprite.member,
                hasDirections: sprite.hasDirections,
                hasStaticY: sprite.hasStaticY,
                offsets: ALL8.map(direction => [sprite.getDirectionOffsetX(direction), sprite.getDirectionOffsetY(direction), sprite.getDirectionOffsetZ(direction)]),
            })),
        };
    }

    const byDirection: Record<string, unknown> = {};

    for (const direction of spec.directions) {
        const bodyPartsFull = structure.getBodyParts(AvatarSetType.Full, geometryType, direction);
        const bodyPartsHead = structure.getBodyParts(AvatarSetType.Head, geometryType, direction);
        const bodyParts: Record<string, unknown> = {};

        for (const bodyPart of bodyPartsFull) {
            const action = governing.get(bodyPart) ?? defaultAction;

            let removes: string[] = [];
            let layerItems = new Map<AvatarFigurePartType, number | string>();

            if (action.definition?.isAnimation) {
                const animation = structure.getAnimation(`${action.definition.state}.${action.actionParameter}`);

                if (animation) {
                    removes = animation.removeData;

                    const layer = animation.getLayerData(0, bodyPart, action.overridingAction);

                    if (layer) layerItems = layer.items;
                }
            }

            const parts = structure.getParts(bodyPart, container, action, geometryType, direction, removes, avatar, layerItems);
            const layers: Record<string, unknown> = {};

            if (action.definition?.isAnimation) {
                const animation = structure.getAnimation(`${action.definition.state}.${action.actionParameter}`);

                for (const frame of spec.frames) {
                    const layer = animation?.getLayerData(frame, bodyPart, action.overridingAction);

                    layers[frame] = layer
                        ? {
                            frame: layer.animationFrame,
                            dx: layer.dx,
                            dy: layer.dy,
                            dz: layer.dz,
                            dd: layer.dd,
                            base: num(layer.base),
                            type: layer.type,
                            actionState: layer.action?.definition?.state ?? null,
                            items: [...layer.items.entries()],
                        }
                        : null;
                }
            }

            const offsets: Record<string, unknown> = {};

            for (const frame of spec.frames) {
                const offset = structure.getFrameBodyPartOffset(action, direction, frame, bodyPart);

                offsets[frame] = [offset.x, offset.y];
            }

            bodyParts[bodyPart] = {
                action: `${action.type}.${action.actionParameter}`,
                parts: parts.map(part => dumpPartContainer(part, spec.frames)),
                layers,
                offsets,
            };
        }

        byDirection[direction] = {
            order: bodyPartsFull,
            headOrder: bodyPartsHead,
            canvasOffsets: {
                [AvatarScaleType.Large]: structure.getCanvasOffsets(sorted, AvatarScaleType.Large, direction),
                [AvatarScaleType.Small]: structure.getCanvasOffsets(sorted, AvatarScaleType.Small, direction),
            },
            bodyParts,
        };
    }

    const result = {
        figure: container.getFigureString(),
        sortedActions: sorted.map(action => ({
            type: action.type,
            param: action.actionParameter,
            id: action.id,
            state: action.definition?.state ?? null,
            precedence: action.definition?.precedence ?? null,
            apd: action.definition?.assetPartDefinition ?? null,
            activePartSet: action.definition?.activePartSet ?? null,
            geometryType: action.definition?.geometryType ?? null,
            isAnimation: action.definition?.isAnimation ?? null,
            overridingAction: action.overridingAction,
        })),
        maxFrames: structure.maxFrames(sorted),
        mainAction: `${mainAction.type}.${mainAction.actionParameter}`,
        geometryType,
        activeBodyParts,
        partColors,
        animations,
        byDirection,
    };

    structure.removeDynamicItems(avatar);

    return result;
};

const dumpGlobals = (structure: AvatarStructure): unknown => {
    const canvases: Record<string, unknown> = {};

    for (const scale of [AvatarScaleType.Large, AvatarScaleType.Small]) {
        for (const geometry of [AvatarGeometryType.Vertical, AvatarGeometryType.Sitting, AvatarGeometryType.Horizontal, AvatarGeometryType.Swim, AvatarGeometryType.SnowwarsHorizontal]) {
            const canvas = structure.getCanvas(scale, geometry);

            canvases[`${scale}.${geometry}`] = canvas
                ? { width: canvas.width, height: canvas.height, offset: [canvas.offset.x, canvas.offset.y], regPoint: [canvas.regPoint.x, canvas.regPoint.y] }
                : null;
        }
    }

    const mandatory: Record<string, unknown> = {};
    const defaults: Record<string, unknown> = {};

    for (const gender of [AvatarGenderType.Male, AvatarGenderType.Female, AvatarGenderType.Unisex]) {
        for (const count of [0, 1, 2]) {
            const ids = structure.getMandatorySetTypeIds(gender, count);

            mandatory[`${gender}.${count}`] = ids;

            for (const id of ids) defaults[`${gender}.${id}`] = structure.getDefaultPartSet(id, gender)?.id ?? null;
        }
    }

    const actionsById: Record<string, unknown> = {};

    for (const id of ['Default', 'Dance', 'Wave', 'Lay', 'CarryItem', 'UseItem', 'Sit', 'Move', 'AvatarEffect', 'Sign', 'Nope']) {
        const definition = structure.getActionDefinition(id);

        actionsById[id] = definition ? { state: definition.state, precedence: definition.precedence, isMain: definition.isMain, isDefault: definition.isDefault } : null;
    }

    const actionsByState: Record<string, unknown> = {};

    for (const state of ['std', 'mv', 'sit', 'lay', 'wave', 'cri', 'usei', 'dance', 'fx', 'sign', 'swim', 'nope']) {
        actionsByState[state] = structure.getActionDefinitionWithState(state)?.id ?? null;
    }

    return {
        canvases,
        mandatory,
        defaults,
        actionsById,
        actionsByState,
        itemIds: structure.getItemIds(),
        isMainAvatarSet: {
            full: structure.isMainAvatarSet(AvatarSetType.Full),
            head: structure.isMainAvatarSet(AvatarSetType.Head),
            body: structure.isMainAvatarSet(AvatarSetType.Body),
        },
    };
};

// getBodyPartsForFigureParts feeds AvatarImage.updateFigure's partial invalidation
const dumpFigurePartProbes = (structure: AvatarStructure): unknown => {
    const avatar = { corpusTag: 'figure-part-probes' } as unknown as IAvatarImage;
    const probes: Record<string, unknown> = {};
    const partTypeSets: AvatarFigurePartType[][] = [
        ['ch', 'ls', 'rs'] as AvatarFigurePartType[],
        ['hr'] as AvatarFigurePartType[],
        ['ri'] as AvatarFigurePartType[],
        ['bd'] as AvatarFigurePartType[],
    ];

    for (const state of ['std', 'wave', 'cri']) {
        const action = new ActiveActionData(state as AvatarActionStateType, 1, 0);

        action.definition = structure.getActionDefinitionWithState(state);

        for (const partTypes of partTypeSets) {
            probes[`${state}:${partTypes.join('+')}`] = structure.getBodyPartsForFigureParts(new Set(partTypes), AvatarSetType.Full, AvatarGeometryType.Vertical, action, avatar) ?? null;
        }
    }

    structure.removeDynamicItems(avatar);

    return probes;
};

export const buildAvatarResolutionGolden = (): unknown => {
    const structure = buildStructure();
    const scenarios: Record<string, unknown> = {};

    for (const spec of SCENARIOS) scenarios[spec.name] = dumpScenario(structure, spec);

    return { globals: dumpGlobals(structure), scenarios, figurePartProbes: dumpFigurePartProbes(structure) };
};
