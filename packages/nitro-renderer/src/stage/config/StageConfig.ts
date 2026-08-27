import type { AutoDetectOptions } from 'pixi.js';

export type StageConfig = {
    resolution: number;
    backgroundAlpha: number;
    // 0 = uncapped (display refresh); animations stay 24fps via the visualization gates
    maxFPS: number;
    rasterBudgetPerFrame: number;
    gpuAutoRestart: boolean;
    // false = submit the full-stage render every tick even when no stamp input moved
    renderOnDemand: boolean;
};

export const DEFAULT_STAGE_CONFIG: StageConfig = {
    resolution: 1,
    backgroundAlpha: 0,
    maxFPS: 0,
    rasterBudgetPerFrame: 32,
    gpuAutoRestart: true,
    renderOnDemand: true,
};

// 'fps.limit' mapping: init option wins over config; absent/0/invalid -> 0 (uncapped,
// pixi runs at display refresh incl. 120Hz), positive N -> ticker capped at N
export const resolveMaxFPS = (configValue: unknown, optionValue?: number): number => {
    const raw = (optionValue !== undefined) ? optionValue : configValue;
    const value = (typeof raw === 'string') ? parseFloat(raw) : raw;

    return ((typeof value === 'number') && Number.isFinite(value) && (value > 0)) ? value : 0;
};

// stage keys are extracted at init; everything else passes through to PrepareRenderer
export type StageInitOptions = Partial<StageConfig> & Partial<AutoDetectOptions>;
