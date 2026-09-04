import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type AvatarEffectSelectedComposerType = {
    effectId: number;
};

export class AvatarEffectSelectedComposer implements IOutgoingPacket<AvatarEffectSelectedComposerType> {
    public constructor(private params: AvatarEffectSelectedComposerType) { }

    public compose(): (number | string | boolean)[] {
        return [
            this.params.effectId
        ];
    }
}
