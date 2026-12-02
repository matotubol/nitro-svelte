/*
 * Runtime configuration (merged config JSONs + window.NitroConfig + URL
 * params). App-scoped: survives reconnects. The engine receives the same data
 * through setRendererConfig — the config loader keeps both in sync.
 *
 * Values are unknown until read: the typed getters VALIDATE instead of casting,
 * because a URL param arrives as a string no matter what its key means and a
 * config JSON can hold anything. An empty string counts as absent — every string
 * key here is a URL or a version, where '' means "not configured".
 */
export class ConfigState {
    values: Record<string, unknown> = $state.raw({});

    getString(key: string): string | undefined {
        const value = this.values[key];

        return typeof value === 'string' && value !== '' ? value : undefined;
    }

    getBoolean(key: string): boolean {
        const value = this.values[key];
        return value === true || value === 'true' || value === '1' || value === 1;
    }

    /** Accepts a number or a numeric string — URL params arrive as strings. */
    getNumber(key: string): number | undefined {
        const value = this.values[key];

        if (typeof value === 'number')
            return Number.isFinite(value) ? value : undefined;

        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);

            return Number.isFinite(parsed) ? parsed : undefined;
        }

        return undefined;
    }

    /** A single string reads as a one-entry list; non-string entries are dropped. */
    getStringList(key: string): string[] | undefined {
        const value = this.values[key];

        if (typeof value === 'string') return value !== '' ? [value] : undefined;

        if (Array.isArray(value)) {
            const strings = value.filter(
                (entry): entry is string => typeof entry === 'string' && entry !== '',
            );

            return strings.length ? strings : undefined;
        }

        return undefined;
    }

    set(values: Record<string, unknown>): void {
        this.values = values;
    }
}

export const config = new ConfigState();
