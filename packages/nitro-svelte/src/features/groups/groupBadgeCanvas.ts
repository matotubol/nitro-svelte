import type { GuildEditorDataMessageType } from '@nitrodevco/nitro-packets';
import { LruCache } from '#base/lib/LruCache';
import { groupBadgeAtlas } from '#base/runtime/assets/groupBadgeAtlas';
import { config } from '#base/runtime/config/config.state.svelte';
import { badgeOffset, groupBadgeLayers, groupBadgeParts } from './groupBadge';
import { groups } from './groups.state.svelte';

type Frame = { image: string; x: number; y: number; w: number; h: number };
export function createGroupBadgeSource() {
    const images = new LruCache<string, Promise<HTMLImageElement>>(8);
    const badges = new LruCache<string, Promise<HTMLCanvasElement | undefined>>(64);
    let palette: GuildEditorDataMessageType | undefined;
    let drawQueue = Promise.resolve();

    function image(url: string): Promise<HTMLImageElement> {
        const cached = images.get(url);
        if (cached) return cached;
        const sheet = new Image();
        sheet.crossOrigin = 'anonymous';
        sheet.src = url;
        const loaded = sheet
            .decode()
            .then(() => sheet)
            .catch((error: unknown) => {
                images.delete(url);
                throw error;
            });
        images.set(url, loaded);
        return loaded;
    }

    async function compose(
        code: string,
        url: string,
        editor: GuildEditorDataMessageType,
    ) {
        const sprites = await groupBadgeAtlas(url);
        const output = document.createElement('canvas');
        output.width = output.height = 39;
        const ctx = output.getContext('2d');
        if (!ctx) return;
        const layer = document.createElement('canvas');
        layer.width = layer.height = 39;
        const draw = layer.getContext('2d', { willReadFrequently: true });
        if (!draw) return;
        async function paint(frame: Frame, x: number, y: number, tint: number) {
            if (!ctx || !draw) return;
            const sheet = await image(frame.image);
            draw.clearRect(0, 0, 39, 39);
            draw.drawImage(
                sheet,
                frame.x,
                frame.y,
                frame.w,
                frame.h,
                0,
                0,
                frame.w,
                frame.h,
            );
            if (tint !== 0xffffff) {
                const pixels = draw.getImageData(0, 0, frame.w, frame.h);
                for (let i = 0; i < pixels.data.length; i += 4) {
                    pixels.data[i] *= (tint >> 16) / 255;
                    pixels.data[i + 1] *= ((tint >> 8) & 255) / 255;
                    pixels.data[i + 2] *= (tint & 255) / 255;
                }
                draw.putImageData(pixels, 0, 0);
            }
            ctx.drawImage(layer, x, y);
        }
        for (const { definition, position, tint } of groupBadgeLayers(
            groupBadgeParts(code),
            editor,
        )) {
            if (!definition) continue;
            const part = sprites.get(definition.fileName);
            if (!part) continue;
            const x = badgeOffset(position % 3, part.w);
            const y = badgeOffset(Math.floor(position / 3), part.h);
            await paint(part, x, y, tint);
            const mask = sprites.get(definition.maskFileName);
            if (mask) await paint(mask, x, y, 0xffffff);
        }
        return output;
    }

    return async (code: string) => {
        const url = config
            .getString('asset.urls.generic')
            ?.replace('%libname%', 'group_badge');
        if (!url || !groupBadgeParts(code).length) return;
        const editor = await groups.badgeEditor();
        if (!editor) return;
        if (palette !== editor) {
            badges.clear();
            palette = editor;
        }
        const key = url + ':' + code;
        const cached = badges.get(key);
        if (cached) return await cached;
        // Keep atlas decoding and pixel tinting bounded even when a large room loads at once.
        const promise = drawQueue.then(() => compose(code, url, editor));
        drawQueue = promise.then(
            () => {},
            () => {
                if (badges.get(key) === promise) badges.delete(key);
            },
        );
        badges.set(key, promise);
        return await promise;
    };
}
