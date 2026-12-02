import { friendlyTime } from '#base/runtime/localization/friendlyTime';

export const profileLastLogin = (seconds: number): string =>
    seconds < 0 ? '-' : friendlyTime(seconds, '.ago');

export function profileTextRuns(template: string, values: Record<string, string>) {
    // Parse markup from hotel captions before substituting player-controlled values.
    let bold = false;
    return template.split(/(<\/?b>)/gi).flatMap(piece => {
        if (piece.toLowerCase() === '<b>') {
            bold = true;
            return [];
        }
        if (piece.toLowerCase() === '</b>') {
            bold = false;
            return [];
        }
        return piece
            ? [
                  {
                      bold,
                      text: piece.replace(
                          /%([^%\s]+)%/g,
                          (token, key: string) => values[key.toLowerCase()] ?? token,
                      ),
                  },
              ]
            : [];
    });
}
