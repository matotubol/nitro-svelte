import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type ReconnectTokenMessageType = {
  token: string;
  validForSeconds: number;
};

/** Arrives after every AuthenticationOK; each one replaces the previously issued token. */
export class ReconnectTokenMessage implements IIncomingPacket<ReconnectTokenMessageType>
{
  public parse(wrapper: IMessageDataWrapper): ReconnectTokenMessageType
  {

    const packet: ReconnectTokenMessageType = {
      token: wrapper.readString(),
      validForSeconds: wrapper.readInt(),
    };

    return packet;
  }
}
