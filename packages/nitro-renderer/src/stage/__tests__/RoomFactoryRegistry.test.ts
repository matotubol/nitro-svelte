import { RoomObjectLogicType, RoomObjectVisualizationType } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { FurnitureLogic } from '../../room/object';
import { LOGIC_REGISTRY, resolveLogic, resolveVisualization, VISUALIZATION_REGISTRY } from '../room/RoomFactoryRegistry';
import golden from './fixtures/room-factories.golden.json';

// frozen class-name tables dumped from the legacy factories before their deletion
const FROZEN_VISUALIZATION = golden.visualization as Record<string, string>;
const FROZEN_DATA = golden.data as Record<string, string>;
const FROZEN_LOGIC = golden.logic as Record<string, string>;

// every constant on the legacy type-string classes
const constantsOf = (source: object): string[] =>
    Object.values(source).filter((value): value is string => typeof value === 'string');

const FORMERLY_SILENT = [
    RoomObjectLogicType.FURNITURE_VIMEO,
    RoomObjectLogicType.FURNITURE_WILDWEST_WANTED,
    RoomObjectLogicType.GAME_SNOWBALL,
    RoomObjectLogicType.GAME_SNOWSPLASH,
];

describe('RoomFactoryRegistry completeness', () => {
    it('covers every RoomObjectVisualizationType constant', () => {
        for (const type of constantsOf(RoomObjectVisualizationType)) {
            expect(VISUALIZATION_REGISTRY[type], `missing visualization entry for "${type}"`).toBeDefined();
        }
    });

    // dead-code coda: the ROOM row is an explicit none-marker — the stand-in gets
    // RoomLogic only, planes render via the stage scene (legacy RoomVisualization deleted)
    it('maps ROOM to null (logic-only stand-in)', () => {
        expect(VISUALIZATION_REGISTRY[RoomObjectVisualizationType.ROOM]).toBeNull();
        expect(FROZEN_VISUALIZATION[RoomObjectVisualizationType.ROOM]).toBeUndefined();
        expect(FROZEN_DATA[RoomObjectVisualizationType.ROOM]).toBeUndefined();
    });

    it('covers every RoomObjectLogicType constant', () => {
        for (const type of constantsOf(RoomObjectLogicType)) {
            expect(LOGIC_REGISTRY[type], `missing logic entry for "${type}"`).toBeDefined();
        }
    });

    it('matches the frozen legacy visualization switch class-for-class', () => {
        for (const type of constantsOf(RoomObjectVisualizationType)) {
            if (type === RoomObjectVisualizationType.ROOM) continue; // null row, asserted above

            expect(FROZEN_VISUALIZATION[type], `missing frozen visualization for "${type}"`).toBeDefined();
            expect(VISUALIZATION_REGISTRY[type]?.visualization.name, `visualization class mismatch for "${type}"`).toBe(FROZEN_VISUALIZATION[type]);
        }
    });

    it('matches the frozen legacy visualization-data switch class-for-class', () => {
        for (const type of constantsOf(RoomObjectVisualizationType)) {
            if (type === RoomObjectVisualizationType.ROOM) continue; // null row, asserted above

            expect(FROZEN_DATA[type], `missing frozen data class for "${type}"`).toBeDefined();
            expect(VISUALIZATION_REGISTRY[type]?.data.name, `data class mismatch for "${type}"`).toBe(FROZEN_DATA[type]);
        }
    });

    it('matches the frozen legacy logic switch class-for-class (silent defaults included)', () => {
        for (const type of constantsOf(RoomObjectLogicType)) {
            expect(FROZEN_LOGIC[type], `missing frozen logic for "${type}"`).toBeDefined();
            expect(LOGIC_REGISTRY[type].name, `logic class mismatch for "${type}"`).toBe(FROZEN_LOGIC[type]);
        }
    });

    it('maps the 4 formerly-silent logic types explicitly to FurnitureLogic', () => {
        for (const type of FORMERLY_SILENT) {
            expect(LOGIC_REGISTRY[type]).toBe(FurnitureLogic);
        }
    });

    it('falls back loudly (never undefined) for unknown type strings', () => {
        expect(resolveVisualization('definitely_not_a_type').visualization).toBe(VISUALIZATION_REGISTRY[RoomObjectVisualizationType.FURNITURE_STATIC]?.visualization);
        expect(resolveLogic('definitely_not_a_type')).toBe(FurnitureLogic);
    });

    // the null ROOM row resolves to the same loud fallback as an unknown string
    it('falls back to furniture_static when resolving the null ROOM row', () => {
        expect(resolveVisualization(RoomObjectVisualizationType.ROOM).visualization).toBe(VISUALIZATION_REGISTRY[RoomObjectVisualizationType.FURNITURE_STATIC]?.visualization);
    });
});
