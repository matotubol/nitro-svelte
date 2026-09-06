import { AvatarFigurePartType as Part } from '@nitrodevco/nitro-api';
import { avatarEditorLayout } from './avatarEditorLayout.generated';
export enum AvatarEditorCategory {
    Generic = 'generic',
    Head = 'head',
    Torso = 'torso',
    Legs = 'legs',
    HotLooks = 'hotlooks',
    Wardrobe = 'wardrobe',
    Nfts = 'nfts',
    Effects = 'effects',
    Misc = 'misc',
}

const categories = [
    { id: AvatarEditorCategory.Generic, label: 'Body', parts: [Part.Head] },
    {
        id: AvatarEditorCategory.Head,
        label: 'Head',
        parts: [
            Part.Hair,
            Part.HeadAccessory,
            Part.HeadAccessoryExtra,
            Part.EyeAccessory,
            Part.FaceAccessory,
        ],
    },
    {
        id: AvatarEditorCategory.Torso,
        label: 'Tops',
        parts: [Part.Chest, Part.ChestPrint, Part.CoatChest, Part.ChestAccessory],
    },
    {
        id: AvatarEditorCategory.Legs,
        label: 'Bottoms',
        parts: [Part.Legs, Part.Shoes, Part.WaistAccessory],
    },
    { id: AvatarEditorCategory.HotLooks, label: 'Hot looks', parts: [] },
    { id: AvatarEditorCategory.Effects, label: 'Effects', parts: [] },
    { id: AvatarEditorCategory.Misc, label: 'Misc', parts: [Part.Pet, Part.Misc] },
    { id: AvatarEditorCategory.Nfts, label: 'NFT avatars', parts: [] },
];

export const avatarEditorPartLabels: Record<string, string> = {
    hd: 'Face',
    hr: 'Hair',
    ha: 'Hats',
    he: 'Head accessories',
    ea: 'Glasses',
    fa: 'Face accessories',
    ch: 'Shirts',
    cc: 'Jackets',
    cp: 'Prints',
    ca: 'Chest accessories',
    lg: 'Trousers',
    sh: 'Shoes',
    wa: 'Waist accessories',
    pt: 'Pets',
    mc: 'Miscellaneous',
};

/** XML determines ordering and metrics; AS3 category models determine figure-part semantics. */
export const avatarEditorCategories = avatarEditorLayout.tabs.map(tab => {
    const category = categories.find(category => category.id === tab.id);
    if (!category) throw new Error(`Unmapped avatar editor category ${tab.id}`);
    return { ...category, width: tab.width, height: tab.height };
});
