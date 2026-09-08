import type { IFurnitureData } from '@nitrodevco/nitro-api';
import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';

/*
 * Localized texts. App-scoped. `isReady` flips when the external texts have
 * streamed in — t() is usable before that (it falls back), so views never
 * have to gate on it, but can if they want to avoid a flash of fallbacks.
 */
export class I18nState {
    isReady = $state(false);
    badgePointLimits: Record<string, number> = $state.raw({});

    private texts: Record<string, string> = $state.raw({});

    t(key: string, fallback?: string, replacements?: Record<string, string>): string {
        let value = this.texts[key] ?? fallback ?? key;

        if (replacements) {
            for (const replaceKey of Object.keys(replacements))
                value = value.replace(`%${replaceKey}%`, replacements[replaceKey]);
        }

        return value;
    }

    merge(texts: Record<string, string>): void {
        this.texts = { ...this.texts, ...texts };
    }

    addFurnitureTexts(furniture: IFurnitureData[]): void {
        if (!furniture || !furniture.length) return;

        const added: Record<string, string> = {};

        for (const item of furniture) {
            switch (item.type) {
                case FurnitureTypeEnum.Floor:
                    added[`roomitem.name.${item.id}`] = item.localizedName;
                    added[`roomitem.desc.${item.id}`] = item.description;
                    break;
                case FurnitureTypeEnum.Wall:
                    added[`wallitem.name.${item.id}`] = item.localizedName;
                    added[`wallitem.desc.${item.id}`] = item.description;
                    break;
            }
        }

        this.texts = { ...this.texts, ...added };
    }
}

export const i18n = new I18nState();
