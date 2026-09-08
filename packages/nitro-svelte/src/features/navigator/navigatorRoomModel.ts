import { ClubLevelEnum } from '@nitrodevco/nitro-api';

import { config } from '#base/runtime/config/config.state.svelte';

export type NavigatorRoomModel = {
    /** `flatModelName` on the wire, and the thumbnail file name. */
    name: string;
    tileSize: number;
    clubLevel: ClubLevelEnum;
};

/*
 * The flash client ships the floor plan list with the swf rather than fetching it, so
 * the same fixed set lives here. `navigator.room.models` in the hotel config replaces it
 * wholesale for a hotel running custom layouts.
 */
const DEFAULT_ROOM_MODELS: NavigatorRoomModel[] = [
    { name: 'model_a', tileSize: 50, clubLevel: ClubLevelEnum.None },
    { name: 'model_b', tileSize: 50, clubLevel: ClubLevelEnum.None },
    { name: 'model_c', tileSize: 50, clubLevel: ClubLevelEnum.None },
    { name: 'model_d', tileSize: 50, clubLevel: ClubLevelEnum.None },
    { name: 'model_e', tileSize: 50, clubLevel: ClubLevelEnum.None },
    { name: 'model_f', tileSize: 50, clubLevel: ClubLevelEnum.None },
    { name: 'model_g', tileSize: 100, clubLevel: ClubLevelEnum.None },
    { name: 'model_h', tileSize: 100, clubLevel: ClubLevelEnum.None },
    { name: 'model_i', tileSize: 100, clubLevel: ClubLevelEnum.None },
    { name: 'model_j', tileSize: 100, clubLevel: ClubLevelEnum.None },
    { name: 'model_k', tileSize: 200, clubLevel: ClubLevelEnum.None },
    { name: 'model_l', tileSize: 200, clubLevel: ClubLevelEnum.None },
    { name: 'model_m', tileSize: 200, clubLevel: ClubLevelEnum.None },
    { name: 'model_n', tileSize: 250, clubLevel: ClubLevelEnum.Club },
    { name: 'model_o', tileSize: 250, clubLevel: ClubLevelEnum.Club },
    { name: 'model_p', tileSize: 250, clubLevel: ClubLevelEnum.Club },
    { name: 'model_q', tileSize: 300, clubLevel: ClubLevelEnum.Club },
    { name: 'model_r', tileSize: 300, clubLevel: ClubLevelEnum.Club },
    { name: 'model_t', tileSize: 350, clubLevel: ClubLevelEnum.Club },
    { name: 'model_u', tileSize: 350, clubLevel: ClubLevelEnum.Club },
    { name: 'model_v', tileSize: 400, clubLevel: ClubLevelEnum.Club },
    { name: 'model_w', tileSize: 400, clubLevel: ClubLevelEnum.Club },
    { name: 'model_x', tileSize: 450, clubLevel: ClubLevelEnum.Club },
    { name: 'model_y', tileSize: 450, clubLevel: ClubLevelEnum.Club },
    { name: 'model_z', tileSize: 500, clubLevel: ClubLevelEnum.Club },
];

const isRoomModel = (value: unknown): value is NavigatorRoomModel => {
    if (typeof value !== 'object' || value === null) return false;

    const candidate = value as Partial<NavigatorRoomModel>;

    return (
        typeof candidate.name === 'string' &&
        candidate.name.length > 0 &&
        typeof candidate.tileSize === 'number' &&
        typeof candidate.clubLevel === 'number'
    );
};

/*
 * Validating rather than casting, for the same reason config's getters do: a hotel JSON
 * can hold anything, and a half-shaped model would render a broken tile with no
 * diagnostic (CONTRIBUTION.md, "Code style").
 */
export const navigatorRoomModels = (): NavigatorRoomModel[] => {
    const configured = config.values['navigator.room.models'];

    if (!Array.isArray(configured)) return DEFAULT_ROOM_MODELS;

    const models = configured.filter(isRoomModel);

    return models.length ? models : DEFAULT_ROOM_MODELS;
};
