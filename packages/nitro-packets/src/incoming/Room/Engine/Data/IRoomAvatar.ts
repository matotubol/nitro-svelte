import type { RoomObjectUserType } from '@nitrodevco/nitro-api';
import type { IRoomAvatarUser } from './IRoomAvatarUser';
import type { IRoomAvatarRentableBot } from './IRoomAvatarRentableBot';

export interface IRoomAvatar {
    webId: number;
    name: string;
    motto: string;
    figure: string;
    objectId: number;
    x: number;
    y: number;
    z: number;
    bodyRotation: number;
    avatarType: RoomObjectUserType;
}

export type RoomAvatar = IRoomAvatar &
    (
        | ({ avatarType: RoomObjectUserType.User } & IRoomAvatarUser)
        | ({ avatarType: RoomObjectUserType.RentableBot } & IRoomAvatarRentableBot)
        | {
              avatarType:
                  | RoomObjectUserType.None
                  | RoomObjectUserType.Bot
                  | RoomObjectUserType.Pet;
          }
    );
