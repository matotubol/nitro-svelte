import type {
    IncomingPacketConstructor,
    IMessageDataWrapper,
} from '@nitrodevco/nitro-api';

/*
 * A recording stand-in for `listen()`. vitest transforms this package through Vite's SSR
 * pipeline, where the Svelte compiler drops $effects entirely — so the real primitive is
 * a silent no-op here. Each handler suite mocks the module onto this bus, which hands
 * back the release function an $effect teardown would call.
 *
 * Shared rather than copied per suite: `vi.mock`'s factory is hoisted, but it may await
 * an import, and ESM gives every suite the same instance.
 */
class PacketBus {
    private readonly handlers = new Map<unknown, ((data: object) => void)[]>();
    private readonly releases = new Set<() => void>();

    get openSubscriptions(): number {
        return this.releases.size;
    }

    register(packet: unknown, handler: (data: object) => void): () => void {
        this.handlers.set(packet, [...(this.handlers.get(packet) ?? []), handler]);

        const release = (): void => {
            this.releases.delete(release);

            this.handlers.set(
                packet,
                (this.handlers.get(packet) ?? []).filter(
                    existing => existing !== handler,
                ),
            );
        };

        this.releases.add(release);

        return release;
    }

    /** Parse a real frame and run it past every handler listening for that packet. */
    deliver<T extends object>(
        packet: IncomingPacketConstructor<T>,
        wrapper: IMessageDataWrapper,
    ): void {
        const parsed = new packet().parse(wrapper);

        for (const handler of this.handlers.get(packet) ?? []) handler(parsed);
    }

    /** What an $effect teardown does when the owning component unmounts. */
    releaseAll(): void {
        for (const release of [...this.releases]) release();
    }

    reset(): void {
        this.handlers.clear();
        this.releases.clear();
    }
}

export const packetBus = new PacketBus();
