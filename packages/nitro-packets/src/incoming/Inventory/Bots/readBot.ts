import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';

export function readBot(wrapper: IMessageDataWrapper) {
    return {
        id: wrapper.readInt(),
        name: wrapper.readString(),
        motto: wrapper.readString(),
        gender: wrapper.readString(),
        figure: wrapper.readString(),
    };
}
