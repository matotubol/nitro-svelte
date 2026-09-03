import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { WiredProgramOrigin } from '@nitrodevco/nitro-api';

/**
 * What the room's wired runtime is doing right now: room-wide counters, then one column
 * per program. A snapshot taken on the room's own turn — there is no subscription.
 */
export type WiredStatusMessageType = {
    queuedEvents: number;
    liveJobs: number;
    firingsRun: number;
    firingsRefused: number;
    breakerSkips: number;
    breakersOpened: number;
    names: string[];
    origins: WiredProgramOrigin[];
    breakerOpen: boolean[];
    openForTicks: number[];
    breakerTrips: number[];
    /** Why each program's last refused firing was refused, as WiredFiringRefusal. */
    lastStruckBy: number[];
    schedules: string[];
};

export class WiredStatusMessage implements IIncomingPacket<WiredStatusMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredStatusMessageType {
        const packet: WiredStatusMessageType = {
            queuedEvents: wrapper.readInt(),
            liveJobs: wrapper.readInt(),
            firingsRun: wrapper.readLong(),
            firingsRefused: wrapper.readLong(),
            breakerSkips: wrapper.readLong(),
            breakersOpened: wrapper.readLong(),
            names: [],
            origins: [],
            breakerOpen: [],
            openForTicks: [],
            breakerTrips: [],
            lastStruckBy: [],
            schedules: [],
        };

        let nameCount = wrapper.readInt();

        while (nameCount > 0) {
            packet.names.push(wrapper.readString());

            nameCount--;
        }

        let originCount = wrapper.readInt();

        while (originCount > 0) {
            packet.origins.push(wrapper.readInt());

            originCount--;
        }

        let breakerCount = wrapper.readInt();

        while (breakerCount > 0) {
            packet.breakerOpen.push(wrapper.readBoolean());

            breakerCount--;
        }

        let openCount = wrapper.readInt();

        while (openCount > 0) {
            packet.openForTicks.push(wrapper.readInt());

            openCount--;
        }

        let tripCount = wrapper.readInt();

        while (tripCount > 0) {
            packet.breakerTrips.push(wrapper.readInt());

            tripCount--;
        }

        let struckCount = wrapper.readInt();

        while (struckCount > 0) {
            packet.lastStruckBy.push(wrapper.readInt());

            struckCount--;
        }

        let scheduleCount = wrapper.readInt();

        while (scheduleCount > 0) {
            packet.schedules.push(wrapper.readString());

            scheduleCount--;
        }

        return packet;
    }
}
