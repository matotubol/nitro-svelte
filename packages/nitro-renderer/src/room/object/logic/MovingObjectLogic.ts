import type {
    IRoomObjectController,
    IRoomObjectUpdateMessage,
    IVector3D,
} from '@nitrodevco/nitro-api';
import { RoomObjectVariableEnum, Vector3d, WiredEasing } from '@nitrodevco/nitro-api';

import { ObjectMoveUpdateMessage } from '../../messages';
import { RoomObjectLogicBase } from './RoomObjectLogicBase';
import { registerMessageStage, UpdateHandlerMap } from './UpdateMessageDispatch';

export class MovingObjectLogic extends RoomObjectLogicBase {
    public static DEFAULT_UPDATE_INTERVAL: number = 500;
    // upper bound on the phase a late status update may carry into the next tile. Absorbs
    // ordinary network jitter without letting a long server stall teleport the object.
    private static MAX_SLIDE_CATCH_UP: number = 100;
    private static TEMP_VECTOR: Vector3d = new Vector3d();

    private _liftAmount: number = 0;
    private _location: Vector3d = new Vector3d();
    private _locationDelta: Vector3d = new Vector3d();
    private _lastUpdateTime: number = 0;
    private _changeTime: number = 0;
    private _updateInterval: number = MovingObjectLogic.DEFAULT_UPDATE_INTERVAL;
    private _easing: WiredEasing = WiredEasing.Linear;
    // a slide accepted since the last update, still waiting to be anchored to a frame
    private _slideStartPending: boolean = false;
    // when that slide replaced one still in flight, the time the old one was due to end
    private _previousSlideEnd: number = NaN;

    public override dispose(): void {
        this._liftAmount = 0;

        super.dispose();
    }

    public override update(time: number): void {
        super.update(time);

        const locationOffset = this.getLocationOffset();

        this.syncLiftAmount(locationOffset);

        if (this._locationDelta.length > 0 || locationOffset)
            this.advanceSlide(locationOffset);

        this._lastUpdateTime = this.time;
    }

    // FurnitureLiftAmount mirrors the offset's z; written only on change
    private syncLiftAmount(locationOffset: IVector3D | undefined): void {
        if (locationOffset) {
            if (this._liftAmount !== locationOffset.z) {
                this._liftAmount = locationOffset.z;

                this.object.model.setValue(
                    RoomObjectVariableEnum.FurnitureLiftAmount,
                    this._liftAmount,
                );
            }
        } else if (this._liftAmount !== 0) {
            this._liftAmount = 0;

            this.object.model.setValue(
                RoomObjectVariableEnum.FurnitureLiftAmount,
                this._liftAmount,
            );
        }
    }

    /*
     * The curve the server asked for, over the slide's own progress. Smooth is ease-in-out
     * cubic; bounce carries one overshoot past the target and settles back onto it, so both
     * end at exactly 1 and the object lands where the server put it.
     */
    private static ease(easing: WiredEasing, progress: number): number {
        switch (easing) {
            case WiredEasing.Smooth:
                return progress < 0.5
                    ? 4 * progress * progress * progress
                    : 1 - Math.pow(-2 * progress + 2, 3) / 2;
            case WiredEasing.Bounce: {
                const overshoot = 1.70158;

                return (
                    1 +
                    (overshoot + 1) * Math.pow(progress - 1, 3) +
                    overshoot * Math.pow(progress - 1, 2)
                );
            }
            default:
                return progress;
        }
    }

    // slide interpolation between _location and _location + _locationDelta, along _easing
    private advanceSlide(locationOffset: IVector3D | undefined): void {
        const vector = MovingObjectLogic.TEMP_VECTOR;

        if (this._slideStartPending) this.anchorSlide();

        let difference = this.time - this._changeTime;

        // legacy midpoint nudge: an exact half-interval sample steps one ms forward
        if (difference === this._updateInterval >> 1) difference++;

        if (difference > this._updateInterval) difference = this._updateInterval;

        if (this._locationDelta.length > 0) {
            vector.assign(this._locationDelta);
            vector.multiply(
                MovingObjectLogic.ease(this._easing, difference / this._updateInterval)
            );
            vector.add(this._location);
        } else {
            vector.assign(this._location);
        }

        if (locationOffset) vector.add(locationOffset);

        this.object.setLocation(vector);

        if (difference === this._updateInterval) {
            // Commit the finished slide into _location: later offset-only renders (e.g. the
            // rotate bounce) draw from it, and an uncommitted slide made them flash the object
            // back to the tile the slide started from.
            this._location.add(this._locationDelta);

            this.clearLocationDelta();
        }
    }

    // A slide is anchored on the first frame that actually draws it, never on the frame
    // before its message arrived. Anchoring early left that first frame already one frame
    // deep into the slide, so the object both skipped the rest of the previous tile and
    // jumped into the next one - a double step on every tile boundary of a walk.
    // Whatever the previous slide still owed when it was replaced carries over (bounded),
    // so a status update landing late keeps the object moving instead of stalling.
    private anchorSlide(): void {
        this._slideStartPending = false;

        let carryOver = isNaN(this._previousSlideEnd)
            ? 0
            : this.time - this._previousSlideEnd;

        if (carryOver < 0) carryOver = 0;
        else if (carryOver > MovingObjectLogic.MAX_SLIDE_CATCH_UP)
            carryOver = MovingObjectLogic.MAX_SLIDE_CATCH_UP;

        this._changeTime = this.time - carryOver;
        this._previousSlideEnd = NaN;
    }

    // any absolute location rebases the slide origin
    private rebaseLocation(message: IRoomObjectUpdateMessage): void {
        if (!message.location) return;

        this._location.assign(message.location);

        // An absolute position cancels an in-flight slide: interpolating the leftover delta
        // from the new base slides the object one extra tile past where the server put it.
        if (!(message instanceof ObjectMoveUpdateMessage)) this.clearLocationDelta();
    }

    private applyMove(message: ObjectMoveUpdateMessage): void {
        if (message.skipPositionUpdate) return;

        if (!message.location) return;

        // read before clearLocationDelta drops the in-flight slide this one replaces
        const previousSlideEnd =
            this._locationDelta.length > 0
                ? this._changeTime + this._updateInterval
                : NaN;

        this._location.assign(message.location);

        this.clearLocationDelta();

        if (message.targetLocation) {
            this._updateInterval = Math.max(
                1,
                isNaN(message.animationTime)
                    ? MovingObjectLogic.DEFAULT_UPDATE_INTERVAL
                    : message.animationTime,
            );
            this._locationDelta.assign(message.targetLocation);
            this._locationDelta.subtract(this._location);
            this._easing = message.easing;
            this._previousSlideEnd = previousSlideEnd;
            this._slideStartPending = true;
        }
    }

    private clearLocationDelta(): void {
        this._locationDelta.x = 0;
        this._locationDelta.y = 0;
        this._locationDelta.z = 0;
        this._easing = WiredEasing.Linear;
        this._slideStartPending = false;
        this._previousSlideEnd = NaN;
    }

    static {
        const handlers = new UpdateHandlerMap<MovingObjectLogic>().on(
            ObjectMoveUpdateMessage,
            (logic, message) => logic.applyMove(message),
        );

        registerMessageStage(MovingObjectLogic, (logic, message, next) => {
            if (!message) return;

            // legacy quirk: this level ran its super chain BEFORE its own work
            next(message);

            logic.rebaseLocation(message);
            handlers.dispatch(logic, message);
        });
    }

    public override setObject(object: IRoomObjectController): void {
        super.setObject(object);

        if (object) this._location.assign(object.getLocation());
    }

    protected getLocationOffset(): IVector3D | undefined {
        return undefined;
    }

    protected get lastUpdateTime(): number {
        return this._lastUpdateTime;
    }

    protected set updateInterval(interval: number) {
        if (interval <= 0) interval = 1;

        this._updateInterval = interval;
    }
}
