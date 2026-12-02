import { createRequestId } from '#base/runtime/session/requestId';
import { readTabValue, writeTabValue } from '#base/runtime/session/tabStorage';
import { LruCache } from '#base/lib/LruCache';

const memory = new LruCache<string, Map<string, string>>(8);
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

function commands(scope: string) {
    const cached = memory.get(scope);
    if (cached) return cached;
    const pending = new Map<string, string>();
    const stored = readTabValue('guildDepartures', scope);
    if (stored) {
        try {
            const decoded: unknown = JSON.parse(stored);
            if (Array.isArray(decoded))
                for (const pair of decoded) {
                    if (
                        Array.isArray(pair) &&
                        pair.length === 2 &&
                        typeof pair[0] === 'string' &&
                        typeof pair[1] === 'string' &&
                        uuid.test(pair[1])
                    )
                        pending.set(pair[0], pair[1]);
                }
        } catch {
            /* An incomplete tab write cannot identify an earlier command. */
        }
    }
    memory.set(scope, pending);
    return pending;
}
export function guildDepartureId(
    scope: string,
    guildId: number,
    action: 'kick' | 'block' | 'delete',
    target: number,
): string {
    const key = JSON.stringify([guildId, action, target]);
    const pending = commands(scope);
    const previous = pending.get(key);
    if (previous) return previous;
    const id = createRequestId();
    pending.set(key, id);
    writeTabValue('guildDepartures', JSON.stringify([...pending]), scope);
    return id;
}
export function finishGuildDeparture(scope: string, id: string): void {
    const pending = commands(scope);
    for (const [terms, requestId] of pending)
        if (requestId === id) {
            pending.delete(terms);
            writeTabValue(
                'guildDepartures',
                pending.size ? JSON.stringify([...pending]) : undefined,
                scope,
            );
            break;
        }
}
