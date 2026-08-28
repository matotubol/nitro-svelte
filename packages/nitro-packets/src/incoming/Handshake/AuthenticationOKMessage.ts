import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type AuthenticationOKMessageType = {
  accountId: number;
  identityId: number;
};

export class AuthenticationOKMessage implements IIncomingPacket<AuthenticationOKMessageType>
{
  public parse(wrapper: IMessageDataWrapper): AuthenticationOKMessageType
  {

    const accountId = wrapper.readInt();

    // [int length][short×n] suggestedLoginActions sit between the two ids
    const suggestedLoginActionCount = wrapper.readInt();

    for (let i = 0; i < suggestedLoginActionCount; i++) wrapper.readShort();

    const packet: AuthenticationOKMessageType = {
      accountId,
      identityId: wrapper.readInt(),
    };

    return packet;
  }
}
