import type { FlashLabelFormat } from '#base/lib/flashText/flashTextRenderer';
import {
    flashLabelStyles,
    type FlashLabelStyleName,
} from '#base/theme/skins/flashLabelStyles';

interface TextField {
    textStyle?: string;
    face?: string;
    size?: number;
    color?: number;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    spacing?: number;
    kerning?: boolean;
    sharpness?: number;
    thickness?: number;
    leading?: number;
    align?: string;
    autoSize?: string;
    wrap?: boolean;
    multiline?: boolean;
    antiAliasType?: string;
}
interface Region {
    width: number;
    height: number;
    tag?: string;
    style?: number;
    text?: TextField;
}
function knownStyle(name: string): name is FlashLabelStyleName {
    return Object.hasOwn(flashLabelStyles, name);
}
function inheritedStyle(region: Region): FlashLabelStyleName {
    if (region.tag === 'button_thick' && region.style === 3) return 'button_shiny_bold';
    if (region.tag === 'tab_button')
        return region.style === 3 ? 'button_shiny_regular' : 'button_tab';
    if (region.style !== undefined && region.style >= 100 && region.style < 200)
        return 'il_regular';
    return region.text?.face === 'Ubuntu' ||
        (region.style !== undefined && region.style >= 3 && region.style <= 5)
        ? 'u_regular'
        : 'regular';
}

/** The named window style supplies defaults. The field's variables override them. */
export function layoutLabelProps(
    region: Region,
    fallback: FlashLabelStyleName = inheritedStyle(region),
) {
    const field = region.text;
    const textStyle =
        field?.textStyle && knownStyle(field.textStyle) ? field.textStyle : fallback;
    const style = flashLabelStyles[textStyle];
    const sourceFace = field?.face ?? style.face;
    const bold =
        field?.bold ??
        (style.face.includes('bold') || sourceFace.toLowerCase().includes('bold'));
    const italic = field?.italic ?? ('italic' in style && style.italic);
    const fontFace =
        sourceFace.toLowerCase().startsWith('ubuntu') &&
        !sourceFace.includes('condensed')
            ? bold
                ? italic
                    ? 'ubuntu-bold-italic'
                    : 'ubuntu-bold'
                : italic
                  ? 'ubuntu-italic'
                  : 'ubuntu-regular'
            : sourceFace.toLowerCase().startsWith('volter')
              ? bold
                  ? 'volter-bold'
                  : 'volter'
              : style.face;
    const format: Partial<FlashLabelFormat> = { italic };
    if (field?.antiAliasType === 'normal' || field?.antiAliasType === 'advanced')
        format.antiAliasType = field.antiAliasType;
    if (field?.sharpness !== undefined) format.sharpness = field.sharpness;
    if (field?.thickness !== undefined) format.thickness = field.thickness;
    if (field?.kerning !== undefined) format.kerning = field.kerning;
    if (field?.spacing !== undefined) format.letterSpacing = field.spacing;
    if (field?.underline !== undefined) format.underline = field.underline;
    const size = field?.size ?? style.fontSize;
    const wrap = field?.wrap ? ('font' as const) : undefined;
    return {
        textStyle,
        fontFace,
        format,
        size,
        color: field?.color,
        center: field?.align === 'center',
        wrap,
        leading: field?.leading,
    };
}
