import type { IRoomObjectUpdateMessage } from '@nitrodevco/nitro-api';
import { LegacyDataType, Vector3d } from '@nitrodevco/nitro-api';

import { ObjectDataUpdateMessage, ObjectMoveUpdateMessage } from '../../../messages';
import { MovingObjectLogic } from '../MovingObjectLogic';
import { FurnitureMultiStateLogic } from './FurnitureMultiStateLogic';

export class FurniturePushableLogic extends FurnitureMultiStateLogic {
    private static ANIMATION_NOT_MOVING: number = 0;
    private static MAX_ANIMATION_COUNT: number = 10;

    constructor() {
        super();

        this.updateInterval = MovingObjectLogic.DEFAULT_UPDATE_INTERVAL;
    }

    public override update(time: number): void {
        super.update(time);

        // On the anchoring frame the slide has started but its first pixel has yet to move.
        if (this.hasActiveMove) return;

        if (this.object.getState(0) !== FurniturePushableLogic.ANIMATION_NOT_MOVING)
            this.object.setState(FurniturePushableLogic.ANIMATION_NOT_MOVING, 0);
    }

    public override processUpdateMessage(message: IRoomObjectUpdateMessage): void {
        if (!message) return;

        const isMoveMessage = message instanceof ObjectMoveUpdateMessage;

        if (!isMoveMessage && message.location) {
            const location = this.object.getLocation();
            const difference = Vector3d.dif(message.location, location);

            if (Math.abs(difference.x) < 2 && Math.abs(difference.y) < 2) {
                const destination = this.movementDestination;
                const tileDistance = Math.max(
                    Math.abs(message.location.x - destination.x),
                    Math.abs(message.location.y - destination.y),
                );
                let prevLocation = location;

                if (tileDistance > 0 && tileDistance <= 1) {
                    // MovingObjectLogic continues from the rendered trajectory while it
                    // is in flight, or from this endpoint if it finished between frames.
                    prevLocation = destination;
                } else if (
                    tileDistance > 1 &&
                    (Math.abs(difference.x) > 1 || Math.abs(difference.y) > 1)
                ) {
                    prevLocation = Vector3d.sum(
                        location,
                        Vector3d.product(difference, 0.5),
                    );
                }

                super.processUpdateMessage(
                    new ObjectMoveUpdateMessage(
                        prevLocation,
                        message.location,
                        message.direction,
                    ),
                );

                return;
            }

            super.processUpdateMessage(
                new ObjectMoveUpdateMessage(
                    message.location,
                    message.location,
                    message.direction,
                ),
            );
        }

        if (message instanceof ObjectDataUpdateMessage) {
            const speed = this.getUpdateIntervalValue(message.state);
            this.updateInterval =
                speed > 0 ? MovingObjectLogic.DEFAULT_UPDATE_INTERVAL / speed : 1;

            const animation = this.getAnimationValue(message.state);

            if (animation !== message.state) {
                const legacyStuff = new LegacyDataType();

                legacyStuff.setString(animation.toString());

                message = new ObjectDataUpdateMessage(
                    animation,
                    legacyStuff,
                    message.extra,
                );
            }
        }

        super.processUpdateMessage(message);
    }

    protected getUpdateIntervalValue(value: number) {
        return Math.trunc(value / FurniturePushableLogic.MAX_ANIMATION_COUNT);
    }

    protected getAnimationValue(value: number) {
        return value % FurniturePushableLogic.MAX_ANIMATION_COUNT;
    }
}
