import type { IRoomMapData } from '@nitrodevco/nitro-api';

export class RoomMapData implements IRoomMapData {
    public width: number = 0;
    public height: number = 0;
    public wallHeight: number = 0;
    public fixedWallsHeight: number = 0;
    public tileMap: { height: number }[][] = [];
    public holeMap: { id: number; x: number; y: number; width: number; height: number; invert: boolean }[] = [];
    public doors: { x: number; y: number; z: number; dir: number }[] = [];
    public dimensions: { minX: number; maxX: number; minY: number; maxY: number } = {
        minX: 0,
        maxX: 0,
        minY: 0,
        maxY: 0,
    };
}
