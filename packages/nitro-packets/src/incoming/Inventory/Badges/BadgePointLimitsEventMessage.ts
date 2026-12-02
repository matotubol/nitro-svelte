import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

import { readPacketList } from '../../../codec/readPacketList';

export type BadgePointLimitsEventMessageType = {
    limits: ReadonlyMap<string, number>;
};

export class BadgePointLimitsEventMessage implements IIncomingPacket<BadgePointLimitsEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): BadgePointLimitsEventMessageType {
        const limits = new Map<string, number>();
        readPacketList(wrapper, group => {
            const prefix = group.readString();
            readPacketList(group, row => {
                const level = row.readInt();
                const limit = row.readInt();
                // Level zero carries the full code after ACH_ for custom badge names.
                const code = `ACH_${prefix}${level === 0 ? '' : level}`;
                if (level < 0 || limit <= 0 || limits.has(code)) {
                    throw new RangeError('Invalid badge point limit');
                }
                limits.set(code, limit);
            });
        });
        return { limits };
    }
}
