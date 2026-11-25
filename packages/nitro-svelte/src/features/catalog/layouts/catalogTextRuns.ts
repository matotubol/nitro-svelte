import {
    externalLink,
    internalLink,
    type ClientLink,
} from '#base/features/navigation/api';

export interface CatalogTextRun {
    text: string;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    color?: string;
    size?: number;
    link?: ClientLink;
}

/** Read the Flash HTML subset from an inert template. Only text and validated
 * formatting are passed to Svelte. No server-supplied elements enter the document. */
export function catalogTextRuns(source: string): CatalogTextRun[] {
    const template = document.createElement('template');
    template.innerHTML = source;
    const runs: CatalogTextRun[] = [];
    function visit(node: Node, format: Omit<CatalogTextRun, 'text'>): void {
        if (node.nodeType === Node.TEXT_NODE) {
            runs.push({ ...format, text: node.textContent ?? '' });
            return;
        }
        if (!(node instanceof Element)) return;
        const element = node;
        const tag = element.tagName.toLowerCase();
        if (['script', 'style', 'template', 'iframe', 'object'].includes(tag)) return;
        if (tag === 'br') {
            runs.push({ text: '\n' });
            return;
        }
        const next = { ...format };
        if (tag === 'b' || tag === 'strong') next.bold = true;
        if (tag === 'i' || tag === 'em') next.italic = true;
        if (tag === 'u') next.underline = true;
        if (tag === 'font') {
            const color = element.getAttribute('color') ?? '';
            if (/^#[\da-f]{6}$/i.test(color)) next.color = color;
            const size = Number(element.getAttribute('size'));
            if (size > 0 && size <= 96) next.size = size;
        }
        if (tag === 'a') {
            const href = element.getAttribute('href') ?? '';
            next.link = externalLink(href) ?? internalLink(href.replace(/^event:/, ''));
        }
        for (const child of element.childNodes) visit(child, next);
        if (tag === 'p') runs.push({ text: '\n' });
    }
    for (const node of template.content.childNodes) visit(node, {});
    return runs;
}
