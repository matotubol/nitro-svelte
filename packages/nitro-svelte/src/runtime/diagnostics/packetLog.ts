import { NitroLogger } from '@nitrodevco/nitro-api';

/*
 * Bounded ring buffer of recent wire traffic. Costs a few hundred small
 * objects at most; pays for itself the first time a live bug needs "what did
 * the server actually send". Dump via window.nitroDebug.packets().
 */
export type PacketLogEntry = {
    t: number;
    dir: 'in' | 'out';
    header: number;
    name: string;
};

class PacketLog {
    private readonly entries: PacketLogEntry[] = [];
    private next = 0;

    constructor(private readonly capacity = 500) {}

    record(dir: 'in' | 'out', header: number, name: string): void {
        const entry: PacketLogEntry = {
            t: Math.round(performance.now()),
            dir,
            header,
            name,
        };

        if (this.entries.length < this.capacity) {
            this.entries.push(entry);
        } else {
            this.entries[this.next] = entry;
        }

        this.next = (this.next + 1) % this.capacity;
    }

    /** oldest → newest */
    dump(): PacketLogEntry[] {
        if (this.entries.length < this.capacity) return [...this.entries];

        return [...this.entries.slice(this.next), ...this.entries.slice(0, this.next)];
    }
}

export const packetLog = new PacketLog();

export type DroppedPacket = {
    header: number;
    /** the packet class, or undefined when nitro-packets has no class for the header */
    name: string | undefined;
    count: number;
};

/* Packets the server sent that nobody consumed; warned once per header. */
class DroppedPacketLog {
    private readonly dropped = new Map<number, DroppedPacket>();

    record(header: number, name: string | undefined): void {
        const seen = this.dropped.get(header);

        if (seen) {
            seen.count += 1;

            return;
        }

        this.dropped.set(header, { header, name, count: 1 });

        NitroLogger.warn(
            name
                ? `${name} (${header}) arrived but nothing listens for it`
                : `header ${header} has no packet class`,
        );
    }

    dump(): DroppedPacket[] {
        return [...this.dropped.values()].sort((a, b) => b.count - a.count);
    }

    reset(): void {
        this.dropped.clear();
    }
}

export const droppedPackets = new DroppedPacketLog();
