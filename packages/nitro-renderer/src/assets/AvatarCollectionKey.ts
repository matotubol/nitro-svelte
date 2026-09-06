// Figure and effect catalogs may reuse furniture library filenames. Their
// collection identity is scoped; sprite/animation names remain the source names.
export function avatarCollectionKey(kind: 'figures' | 'effects', library: string): string {
    return `${kind}/${library}`;
}
