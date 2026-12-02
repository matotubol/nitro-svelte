import { i18n } from './i18n.state.svelte';

const units = [
    [31536000, 'year'],
    [2592000, 'month'],
    [86400, 'day'],
    [3600, 'hour'],
    [60, 'minute'],
    [1, 'second'],
] as const;

export function friendlyTime(seconds: number, suffix: '' | '.ago' = ''): string {
    const [size, unit] = units.find(([size]) => seconds > 3 * size) ?? units[5];
    const amount = Math.round(seconds / size);
    return i18n
        .t(
            'friendlytime.' + unit + 's' + suffix,
            amount + ' ' + unit + (amount === 1 ? '' : 's') + (suffix ? ' ago' : ''),
            { amount: String(amount), AMOUNT: String(amount) },
        )
        .replace(
            /%\{AMOUNT\|([^|}]*)\|([^|}]*)\|([^}]*)\}/gi,
            (_, zero: string, one: string, many: string) =>
                (amount === 0 ? zero : amount === 1 ? one : many).replaceAll(
                    '%%',
                    String(amount),
                ),
        );
}
