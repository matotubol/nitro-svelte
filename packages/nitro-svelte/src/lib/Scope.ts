import { NitroLogger } from '@nitrodevco/nitro-api';

/*
 * Lifetime scopes — see CLAUDE.md "Lifetime scopes" for who owns what. Children
 * reset before their parent's own callbacks run. Register from a state class
 * constructor: `connectionScope.onReset(() => this.reset())`.
 */
export class Scope {
    private readonly callbacks = new Set<() => void>();
    private readonly children: Scope[] = [];

    constructor(
        private readonly name: string,
        parent?: Scope,
    ) {
        parent?.children.push(this);
    }

    onReset(callback: () => void): () => void {
        this.callbacks.add(callback);

        return () => this.callbacks.delete(callback);
    }

    reset(): void {
        for (const child of this.children) child.reset();

        for (const callback of this.callbacks) {
            try {
                callback();
            } catch (err) {
                NitroLogger.error(`Scope[${this.name}] reset callback failed`, err);
            }
        }
    }
}

export const appScope = new Scope('app');
export const connectionScope = new Scope('connection', appScope);
export const roomScope = new Scope('room', connectionScope);
