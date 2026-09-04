import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type AvatarEffectActivatedComposerType = {
    effectId: number;
};

export class AvatarEffectActivatedComposer implements IOutgoingPacket<AvatarEffectActivatedComposerType> {
    public constructor(private params: AvatarEffectActivatedComposerType) { }

    public compose(): (number | string | boolean)[] {
        return [
            this.params.effectId
        ];
    }
}
