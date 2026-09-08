import {
    AvatarEffectActivatedMessage,
    AvatarEffectAddedMessage,
    AvatarEffectExpiredMessage,
    AvatarEffectSelectedMessage,
    AvatarEffectsMessage,
    HotLooksMessage,
    UserNftWardrobeMessage,
    UserNftWardrobeSelectionMessage,
    WardrobeMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { avatarEditor } from '../avatarEditor.state.svelte';
import { editorGender } from '../avatarEditorFigure';

/** Inventory pushes and outstanding wardrobe replies survive closing the window. */
export function avatarEditorInventoryHandler(): void {
    listen(WardrobeMessage, data => avatarEditor.setWardrobe(data.outfits));
    listen(HotLooksMessage, data =>
        avatarEditor.setHotLooks(
            data.hotLooks.map(outfit => ({
                ...outfit,
                gender: editorGender(outfit.gender),
            })),
        ),
    );
    listen(UserNftWardrobeMessage, data =>
        avatarEditor.setNfts(
            data.nftAvatars.map(outfit => ({
                ...outfit,
                gender: editorGender(outfit.gender),
            })),
        ),
    );
    listen(UserNftWardrobeSelectionMessage, data =>
        avatarEditor.setNftSelection(data.currentTokenId, {
            figure: data.fallbackFigure,
            gender: editorGender(data.fallbackGender),
        }),
    );
    listen(AvatarEffectsMessage, data =>
        avatarEditor.setEffects(
            data.effects.map(effect => ({
                ...effect,
                id: effect.type,
                receivedAt: Date.now(),
            })),
        ),
    );
    listen(AvatarEffectAddedMessage, data =>
        avatarEditor.addEffect(data.effectId, data.duration, data.isPermanent),
    );
    listen(AvatarEffectActivatedMessage, data =>
        avatarEditor.activateEffect(data.effectId),
    );
    listen(AvatarEffectExpiredMessage, data =>
        avatarEditor.expireEffect(data.effectId),
    );
    listen(AvatarEffectSelectedMessage, data =>
        avatarEditor.setActiveEffect(data.effectId),
    );
}
