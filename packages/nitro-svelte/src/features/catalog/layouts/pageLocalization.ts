import type { CatalogPage } from '../catalogOffer';
import { resolveCatalogLayout } from './catalogPageLayouts';

const header = 'catalog.header.description';
const description = 'ctlg_description';
const numbered = ['ctlg_text_1', 'ctlg_text_2', 'ctlg_text_3'];
const defaultTexts = [header, description, 'ctlg_special_txt', ...numbered.slice(0, 2)];
const defaultImages = [
    'catalog.header.image',
    'ctlg_teaserimg_1',
    'ctlg_special_img',
    'ctlg_teaserimg_2',
    'ctlg_teaserimg_3',
];

function textFields(code: string): readonly string[] {
    // Turbo's imported guilds pages store the body in slot 2 and the heading in slot 3.
    if (code === 'guilds')
        return [header, 'ctlg_text_1', description, 'ctlg_special_txt'];
    switch (resolveCatalogLayout(code)?.template) {
        case 'pets':
        case 'pets2':
        case 'pets3':
            return [header, ...numbered];
        case 'info_rentables':
            return [header, ...numbered, 'ctlg_text_4', 'ctlg_text_5'];
        case 'info_duckets':
        case 'info_loyalty':
        case 'builders_club_frontpage':
        case 'builders_club_addons':
        case 'builders_club_loyalty':
            return [description];
        case 'trophies':
            return ['trophy.description', 'trophy.enscription'];
        case 'frontpage_featured':
            return code === 'frontpage4' ? ['ctlg_txt1', 'ctlg_txt2'] : defaultTexts;
        default:
            return defaultTexts;
    }
}

export function pageText(
    page: CatalogPage | undefined,
    field: string,
): string | undefined {
    if (!page) return undefined;
    const index = textFields(page.layoutCode).indexOf(field);
    const text = index < 0 ? undefined : page.textDatas.at(index);
    // Imported Turbo forum pages keep the article in the special-info slot.
    const value =
        page.layoutCode === 'guild_forum' && field === description
            ? text || page.textDatas[2]
            : text;
    return value?.replace(/\r\n?/g, '\n');
}

export function pageImage(
    page: CatalogPage | undefined,
    field: string,
): string | undefined {
    if (!page) return undefined;
    const index = defaultImages.indexOf(field);
    if (page.layoutCode === 'frontpage4' && index > 1) return undefined;
    return page.imageDatas[index] || undefined;
}
