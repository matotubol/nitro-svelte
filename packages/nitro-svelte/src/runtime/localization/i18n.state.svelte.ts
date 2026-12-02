import type { IFurnitureData } from '@nitrodevco/nitro-api';
import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';

const ROMAN_BADGE_LEVELS = [
    'I',
    'II',
    'III',
    'IV',
    'V',
    'VI',
    'VII',
    'VIII',
    'IX',
    'X',
    'XI',
    'XII',
    'XIII',
    'XIV',
    'XV',
    'XVI',
    'XVII',
    'XVIII',
    'XIX',
    'XX',
    'XXI',
    'XXII',
    'XXIII',
    'XXIV',
    'XXV',
    'XXVI',
    'XXVII',
    'XXVIII',
    'XXIX',
    'XXX',
];

/*
 * Localized texts. App-scoped. `isReady` flips when the external texts have
 * streamed in — t() is usable before that (it falls back), so views never
 * have to gate on it, but can if they want to avoid a flash of fallbacks.
 */
export class I18nState {
    isReady = $state(false);
    private badgePointLimits = $state.raw<ReadonlyMap<string, number>>();

    private texts: Record<string, string> = $state.raw({});

    interpolate(text: string): string {
        for (let pass = 0; pass < 3 && text.includes('${'); pass++) {
            const expanded = text.replace(/\$\{([^}]*)\}/g, (token, key: string) =>
                Object.hasOwn(this.texts, key) ? this.texts[key] : token,
            );
            if (expanded === text) break;
            text = expanded;
        }
        return text;
    }

    t(key: string, fallback?: string, replacements?: Record<string, string>): string {
        const value = this.texts[key] ?? fallback ?? key;
        if (!replacements) return value;
        return value.replace(/%([^%\s]+)%/g, (token, name: string) =>
            Object.hasOwn(replacements, name) ? replacements[name] : token,
        );
    }

    setBadgePointLimits(limits?: ReadonlyMap<string, number>): void {
        this.badgePointLimits = limits;
    }

    badgeName(code: string, fallback = code): string {
        return this.badgeText('name', code, fallback);
    }

    badgeDescription(code: string, fallbackLimit?: number): string {
        return this.badgeText('desc', code, '', fallbackLimit);
    }

    private badgeText(
        kind: 'name' | 'desc',
        code: string,
        fallback: string,
        fallbackLimit?: number,
    ): string {
        const prefix = `badge_${kind}_`;
        if (!code.startsWith('ACH_')) return this.t(prefix + code, fallback);

        const tier = /^(ACH_.*?)(\d+)$/.exec(code);
        const text =
            this.t(prefix + code, '') ||
            (tier ? this.t(prefix + tier[1], '') : '') ||
            fallback;
        const roman = tier ? ROMAN_BADGE_LEVELS[Number(tier[2]) - 1] : undefined;
        if (kind === 'desc' && /%limit%|%%/.test(text)) {
            const limit = this.badgePointLimits?.get(code) ?? fallbackLimit;
            if (limit === undefined) return '';
            return text.replace(/%limit%|%%|%roman%/g, token =>
                token === '%roman%' ? (roman ?? token) : String(limit),
            );
        }
        return roman ? text.replaceAll('%roman%', roman) : text;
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
