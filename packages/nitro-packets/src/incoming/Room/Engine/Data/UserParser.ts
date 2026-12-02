import { RoomObjectUserType, type IMessageDataWrapper } from '@nitrodevco/nitro-api';
import type { RoomAvatar } from './IRoomAvatar';
import { convertSwimFigure } from './SwimFigureUtils';

export const UserParser = (wrapper: IMessageDataWrapper): RoomAvatar => {
    const identity = {
        webId: wrapper.readInt(),
        name: wrapper.readString(),
        motto: wrapper.readString(),
        figure: wrapper.readString(),
        objectId: wrapper.readInt(),
        x: wrapper.readInt(),
        y: wrapper.readInt(),
        z: parseFloat(wrapper.readString()),
        bodyRotation: wrapper.readInt(),
    };
    const avatarType = wrapper.readInt();
    switch (avatarType) {
        case RoomObjectUserType.User: {
            const gender = wrapper.readString();
            const groupId = wrapper.readInt();
            const groupStatus = wrapper.readInt();
            const groupName = wrapper.readString();
            const swimFigure = wrapper.readString();
            return {
                ...identity,
                avatarType,
                gender,
                groupId,
                groupStatus,
                groupName,
                swimFigure,
                figure: swimFigure
                    ? convertSwimFigure(swimFigure, identity.figure, gender)
                    : identity.figure,
                activityPoints: wrapper.readInt(),
                isModerator: wrapper.readBoolean(),
            };
        }
        case RoomObjectUserType.RentableBot: {
            const gender = wrapper.readString();
            const ownerId = wrapper.readInt();
            const ownerName = wrapper.readString();
            const count = wrapper.readInt();
            if (count < 0) throw new RangeError('Negative bot skill count');
            const skills: number[] = [];
            for (let index = 0; index < count; index++)
                skills.push(wrapper.readShort());
            return { ...identity, avatarType, gender, ownerId, ownerName, skills };
        }
        case RoomObjectUserType.None:
        case RoomObjectUserType.Bot:
        case RoomObjectUserType.Pet:
            return { ...identity, avatarType };
        default:
            throw new RangeError('Unknown room avatar type ' + avatarType);
    }
};
