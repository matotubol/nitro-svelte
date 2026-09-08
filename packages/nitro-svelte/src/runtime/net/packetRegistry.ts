import type {
    IncomingPacketConstructor,
    OutgoingPacketConstructor,
} from '@nitrodevco/nitro-api';
import { GetIncomingPackets, GetOutgoingPackets } from '@nitrodevco/nitro-packets';

// built once per page: the generated tables are static, and every SocketClient shares them
const incomingByHeader = new Map<number, IncomingPacketConstructor<object>>();
const incomingHeaderByCtor = new Map<IncomingPacketConstructor<object>, number>();
const outgoingHeaderByCtor = new Map<OutgoingPacketConstructor<object>, number>();

for (const [header, ctor] of Object.entries(
    GetIncomingPackets() as Record<number, IncomingPacketConstructor<object>>,
)) {
    incomingByHeader.set(Number(header), ctor);
    incomingHeaderByCtor.set(ctor, Number(header));
}

for (const [header, ctor] of Object.entries(
    GetOutgoingPackets() as Record<number, OutgoingPacketConstructor<object>>,
)) {
    outgoingHeaderByCtor.set(ctor, Number(header));
}

/** The class that parses a server header, or undefined when nitro-packets has none for it. */
export const incomingPacketFor = (
    header: number,
): IncomingPacketConstructor<object> | undefined => incomingByHeader.get(header);

/** The header a packet class is registered under, or undefined when it is not. */
export const incomingHeaderOf = (
    packet: IncomingPacketConstructor<object>,
): number | undefined => incomingHeaderByCtor.get(packet);

/** The header a composer class goes out under, or undefined when it is not registered. */
export const outgoingHeaderOf = <T extends object>(
    packet: OutgoingPacketConstructor<T>,
): number | undefined =>
    // constructor params are contravariant: a concrete composer class is not an OutgoingPacketConstructor<object> by itself
    outgoingHeaderByCtor.get(packet as OutgoingPacketConstructor<object>);
