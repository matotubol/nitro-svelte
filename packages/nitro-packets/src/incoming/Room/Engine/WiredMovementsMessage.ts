import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

import type { IWiredMovement } from './Data/IWiredMovement';

/** Every wired-driven move a room made in one tick, as one uniform row per subject. */
export type WiredMovementsMessageType = {
    moves: IWiredMovement[];
};

/** Centi-units to tiles: the wire never carries an altitude as a decimal string. */
const CENTI = 100;

export class WiredMovementsMessage implements IIncomingPacket<WiredMovementsMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredMovementsMessageType {
        const packet: WiredMovementsMessageType = { moves: [] };

        let count = wrapper.readInt();

        while (count > 0) {
            const kind = wrapper.readByte();
            const objectId = wrapper.readInt();
            const sourceX = wrapper.readInt();
            const sourceY = wrapper.readInt();
            const sourceZ = wrapper.readInt() / CENTI;
            const targetX = wrapper.readInt();
            const targetY = wrapper.readInt();
            const targetZ = wrapper.readInt() / CENTI;
            const durationMs = wrapper.readInt();
            const easing = wrapper.readByte();
            const bodyRotation = wrapper.readByte();
            const headRotation = wrapper.readByte();
            const anchorKind = wrapper.readInt();
            const anchorId = wrapper.readInt();

            packet.moves.push({
                kind,
                objectId,
                sourceX,
                sourceY,
                sourceZ,
                targetX,
                targetY,
                targetZ,
                durationMs,
                easing,
                bodyRotation,
                headRotation,
                anchorKind,
                anchorId,
            });

            count--;
        }

        return packet;
    }
}
