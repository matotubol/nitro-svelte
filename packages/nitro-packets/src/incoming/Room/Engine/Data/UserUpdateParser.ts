import { AvatarActionStateType, type IMessageDataWrapper } from '@nitrodevco/nitro-api';

import { IRoomAvatarUpdate } from './IRoomAvatarUpdate';

export const UserUpdateParser = (wrapper: IMessageDataWrapper): IRoomAvatarUpdate => {
    const item = {
        objectId: wrapper.readInt(),
        sourceX: wrapper.readInt(),
        sourceY: wrapper.readInt(),
        sourceZ: parseFloat(wrapper.readString()),
        headRotation: (wrapper.readInt() % 8) * 45,
        bodyRotation: (wrapper.readInt() % 8) * 45,
        targetX: 0,
        targetY: 0,
        targetZ: 0,
        height: 0,
        didMove: false,
        skateJump: false,
        canStandUp: false,
        actions: [],
    } as IRoomAvatarUpdate;

    const status = wrapper.readString();

    const parts = status.split('/');

    for (const part of parts) {
        const pieces = part.split(' ');

        if (pieces[0] === '') continue;

        if (pieces.length >= 2) {
            switch (pieces[0]) {
                case AvatarActionStateType.Walk: {
                    const values = pieces[1].split(',');

                    // a malformed triple means no move, not a walk to NaN
                    // (CONTRIBUTION.md: no silent coercion)
                    const targetX = Number.parseInt(values[0], 10);
                    const targetY = Number.parseInt(values[1], 10);
                    const targetZ = Number.parseFloat(values[2]);

                    if (
                        values.length >= 3 &&
                        !Number.isNaN(targetX) &&
                        !Number.isNaN(targetY) &&
                        !Number.isNaN(targetZ)
                    ) {
                        item.targetX = targetX;
                        item.targetY = targetY;
                        item.targetZ = targetZ;
                        item.didMove = true;
                        item.skateJump = values[3] === 'skatejump';
                    }

                    break;
                }
                case AvatarActionStateType.Sit: {
                    if (pieces.length >= 3) item.canStandUp = pieces[2] === '1';

                    item.height = parseFloat(pieces[1]);
                    break;
                }
                case AvatarActionStateType.Lay: {
                    item.height = Math.abs(parseFloat(pieces[1]));
                    break;
                }
            }

            item.actions.push({ key: pieces[0], value: pieces[1] });
        }
    }

    return item;
};
