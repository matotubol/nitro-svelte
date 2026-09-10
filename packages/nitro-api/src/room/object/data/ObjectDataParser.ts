import type { IMessageDataWrapper } from '../../../communication/IMessageDataWrapper';

import { GetObjectDataForFlags } from './GetObjectDataForFlags';

export const ObjectDataParser = (wrapper: IMessageDataWrapper) => {
    const flags = wrapper.readInt();
    const objectData = GetObjectDataForFlags(flags);

    if (objectData) objectData.parseWrapper(wrapper);

    return objectData;
};
