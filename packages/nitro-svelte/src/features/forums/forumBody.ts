type TextRun = { text: string; bold: boolean; italic: boolean; underline: boolean };

function runs(text: string, bold = false, italic = false): TextRun[] {
    const result: TextRun[] = [];
    const pattern = /\\?(?:\*([^*]+)\*|_([^_]+)_|@\S+)/g;
    let start = 0;
    function plain(value: string, underline = false) {
        if (value) result.push({ text: value, bold, italic, underline });
    }
    for (const match of text.matchAll(pattern)) {
        const index = match.index;
        const token = match[0];
        plain(text.slice(start, index));
        if (token.startsWith('\\')) plain(token.slice(1));
        else if (token.startsWith('*')) result.push(...runs(match[1], true, italic));
        else if (token.startsWith('_')) result.push(...runs(match[2], bold, true));
        else if (index === 0 || text[index - 1] === ' ') plain(token.slice(1), true);
        else plain(token);
        start = index + token.length;
    }
    plain(text.slice(start));
    return result;
}

export function forumBody(text: string) {
    return text.split(/\r\n?|\n/).map(line => {
        const quoted = line.startsWith('>');
        return { quoted, runs: runs(quoted ? line.replace(/^> ?/, '') : line) };
    });
}
