/** Dynamic styles used by Flash region windows, independent of their bitmap artwork. */
export const REGION_SKINS = {
    none: '',
    underline: 'enabled:hover:underline enabled:focus-visible:underline',
    lifted: 'enabled:hover:-translate-y-px enabled:hover:brightness-110',
    browse: 'enabled:hover:brightness-125 enabled:hover:drop-shadow-sm',
} as const;
export type RegionStyle = keyof typeof REGION_SKINS;
