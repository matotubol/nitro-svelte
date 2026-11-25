import type {
    CatalogPurchaseErrorType,
    IIncomingPacket,
    IMessageDataWrapper,
} from '@nitrodevco/nitro-api';

export type CatalogPurchaseResultMessageType = {
    requestId: string;
    error: CatalogPurchaseErrorType;
    activityPointType: number;
};

export class CatalogPurchaseResultMessage implements IIncomingPacket<CatalogPurchaseResultMessageType> {
    public parse(wrapper: IMessageDataWrapper): CatalogPurchaseResultMessageType {
        return {
            requestId: wrapper.readString(),
            error: wrapper.readInt(),
            activityPointType: wrapper.readInt(),
        };
    }
}
