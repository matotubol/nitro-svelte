import { loadCompressedJson } from '#base/runtime/boot/loaders';
import { parseNitroAtlasManifest } from '@nitrodevco/nitro-renderer';

type BadgeSprite = { image: string; x: number; y: number; w: number; h: number };
type BadgeAtlas = ReadonlyMap<string, BadgeSprite>;

async function loadAtlas(url: string): Promise<BadgeAtlas> {
    const manifest = parseNitroAtlasManifest(await loadCompressedJson(url));
    const sprites = new Map<string, BadgeSprite>();
    for (const { spritesheet } of manifest.documents) {
        if (!spritesheet?.meta.image) continue;
        const image = new URL(spritesheet.meta.image, new URL(url, document.baseURI))
            .href;
        for (const [name, item] of Object.entries(spritesheet.frames)) {
            if (name.startsWith('badgepart_') && !item.rotated && !item.trimmed)
                sprites.set(name.slice('badgepart_'.length), { image, ...item.frame });
        }
    }
    return sprites;
}

// The hotel supplies one immutable group_badge atlas for every group and editor.
let current: { url: string; request: Promise<BadgeAtlas> } | undefined;
export function groupBadgeAtlas(url: string) {
    if (current?.url === url) return current.request;
    const request = loadAtlas(url).catch((error: unknown) => {
        if (current?.request === request) current = undefined;
        throw error;
    });
    current = { url, request };
    return request;
}
