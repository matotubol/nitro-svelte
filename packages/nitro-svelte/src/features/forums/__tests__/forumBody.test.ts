import { expect, it } from 'vitest';
import { forumBody } from '../forumBody';

it('formats forum text and quoted lines while preserving literal player text', () => {
    const [first, second] = forumBody('> *one _two_*\r\n@Alice <tag> \\*plain*');
    expect(first.quoted).toBe(true);
    expect(first.runs[1]).toMatchObject({ text: 'two', bold: true, italic: true });
    expect(second.runs[0]).toMatchObject({ text: 'Alice', underline: true });
    expect(second.runs.map(x => x.text).join('')).toBe('Alice <tag> *plain*');
});
