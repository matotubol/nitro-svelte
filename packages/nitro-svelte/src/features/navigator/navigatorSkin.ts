/** navigator.xml text overrides and CategoryElementFactory's alternating row tint. */
export const NAVIGATOR_SKIN = {
    text: 'text-style-u-regular text-black',
    heading: 'font-ubuntu text-[14px] font-normal text-[#0f557b]',
    tileName: 'font-ubuntu-bold text-[10px] text-black',
    population: 'text-style-u-bold text-white',
    // The `talent_task_progress_bg` pixel under the tabs in the React reference.
    tabDivider: '#242424',
    // getModulatedBackgroundColor(9412607, 0xffffff).
    rowTints: ['#d6eeff', '#ffffff'],
} as const;
