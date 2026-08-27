import { GetTickerTime } from '../../utils/GetTickerTime';

// Monotonic frame index + ticker-derived time; advanced once per FrameDriver tick.
export class FrameClock {
    // classic Habbo sprite-animation cadence (~24fps). Duplicates the frozen
    // RoomObjectSpriteVisualization.UPDATE_TIME_INCREASER — keep both at 41.
    public static readonly ANIMATION_INTERVAL_MS = 41;

    private _frame = 0;

    public get frame(): number {
        return this._frame;
    }

    public get time(): number {
        return GetTickerTime();
    }

    // named source for stage code that steps at the animation cadence, not the tick rate
    public get animationIntervalMs(): number {
        return FrameClock.ANIMATION_INTERVAL_MS;
    }

    public advance(): void {
        this._frame++;
    }
}
