import { catalogNavigation } from '#base/features/catalog/api';
import { room } from '#base/features/room/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';

export type ClientLink =
    | { kind: 'external'; url: string }
    | { kind: 'catalog'; page: string }
    | { kind: 'room'; id: number }
    | { kind: 'navigator' }
    | { kind: 'hcCenter' };

export function externalLink(
    content: string,
): Extract<ClientLink, { kind: 'external' }> | undefined {
    try {
        const url = new URL(content);
        if (url.protocol === 'https:' || url.protocol === 'http:')
            return { kind: 'external', url: url.href };
    } catch {
        /* Empty or malformed external destination. */
    }
    return undefined;
}

export function internalLink(content: string): ClientLink | undefined {
    if (content === 'habboUI/open/hccenter') return { kind: 'hcCenter' };
    const [domain, action, ...parts] = content.split('/');
    if (domain === 'catalog' && action === 'open')
        return { kind: 'catalog', page: parts.join('/') };
    if (domain === 'navigator' && action === 'open') return { kind: 'navigator' };
    if (domain === 'navigator' && action === 'goto') {
        const id = Number(parts[0]);
        if (Number.isInteger(id) && id > 0 && id <= 0x7fffffff)
            return { kind: 'room', id };
    }
    return undefined;
}

export function followInternalLink(path: string): void {
    const link = internalLink(path);
    if (link) followLink(link);
}

export function followLink(link: ClientLink): void {
    switch (link.kind) {
        case 'hcCenter':
            windows.show('hcCenter');
            break;
        case 'external':
            window.open(link.url, '_blank', 'noopener,noreferrer');
            break;
        case 'catalog':
            catalogNavigation.open(link.page);
            break;
        case 'navigator':
            windows.show('navigator');
            break;
        case 'room':
            room.enter(link.id);
            break;
    }
}
