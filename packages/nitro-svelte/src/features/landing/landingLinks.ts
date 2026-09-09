export type LandingLink =
    | { kind: 'external'; url: string }
    | { kind: 'catalog'; page: string }
    | { kind: 'room'; id: number }
    | { kind: 'navigator' };

export function landingLink(type: number, content: string): LandingLink | undefined {
    if (type === 0) {
        try {
            const url = new URL(content);
            if (url.protocol === 'https:' || url.protocol === 'http:')
                return { kind: 'external', url: url.href };
        } catch {
            /* Empty or malformed external destination. */
        }
        return undefined;
    }
    if (type !== 1) return undefined;
    const [domain, action, ...parts] = content.split('/');
    if (domain === 'catalog' && action === 'open')
        return { kind: 'catalog', page: parts.join('/') };
    if (domain === 'navigator' && (action === 'goto' || action === 'open')) {
        if (action === 'open') return { kind: 'navigator' };
        const id = Number(parts[0]);
        if (Number.isInteger(id) && id > 0 && id <= 0x7fffffff)
            return { kind: 'room', id };
    }
    return undefined;
}

export function landingImage(value: string, library: string): string | undefined {
    if (!value) return undefined;
    const expanded = value.replaceAll('${image.library.url}', library);
    if (expanded.startsWith('/') && !expanded.startsWith('//')) return expanded;
    try {
        const url = new URL(expanded, library || undefined);
        if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    } catch {
        /* An unconfigured library must not become a broken relative request. */
    }
    return undefined;
}
