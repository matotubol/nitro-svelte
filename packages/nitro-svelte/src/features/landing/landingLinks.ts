import {
    externalLink,
    internalLink,
    type ClientLink,
} from '#base/features/navigation/api';

export function landingLink(type: number, content: string): ClientLink | undefined {
    if (type === 0) return externalLink(content);
    if (type === 1) return internalLink(content);
    return undefined;
}

export function landingImage(value: string, library: string): string | undefined {
    if (!value) return undefined;
    const base = library.startsWith('//') ? `https:${library}` : library;
    const expanded = value.replaceAll('${image.library.url}', base);
    if (expanded.startsWith('/') && !expanded.startsWith('//')) return expanded;
    try {
        const uri = expanded.startsWith('//') ? `https:${expanded}` : expanded;
        const url = new URL(uri, base || undefined);
        if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    } catch {
        /* An unconfigured library must not become a broken relative request. */
    }
    return undefined;
}
