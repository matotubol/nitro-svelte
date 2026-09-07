import type { IRoomObjectController } from '@nitrodevco/nitro-api';
import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
import { expect, it } from 'vitest';

import { type RoomObjectEntry,RoomObjectRegistry } from '../room/RoomObjectRegistry';
it('keeps floor and wall instances distinct even when their name and ID match', () => {
    const registry = new RoomObjectRegistry();
    const floor = {id: 7, instanceId: 1, type: 'window_basic'} as IRoomObjectController;
    const wall = {id: 7, instanceId: 2, type: 'window_basic'} as IRoomObjectController;
    registry.add({object: floor, category: RoomObjectCategoryEnum.Floor} as RoomObjectEntry);
    registry.add({object: wall, category: RoomObjectCategoryEnum.Wall} as RoomObjectEntry);
    expect(registry.categoryForObject(floor)).toBe(RoomObjectCategoryEnum.Floor);
    expect(registry.categoryForObject(wall)).toBe(RoomObjectCategoryEnum.Wall);
    expect(registry.categoryForObject({...wall})).toBeUndefined();
    registry.remove(RoomObjectCategoryEnum.Wall, 7);
    // Final hover-out events still carry the removed object; no strong entry remains.
    expect(registry.categoryForObject(wall)).toBe(RoomObjectCategoryEnum.Wall);
    expect(registry.size).toBe(1);
    registry.drain(); expect(registry.size).toBe(0);
});
