import type {
    IBinaryWriter,
    IMessageDataWrapper,
    IncomingPacketConstructor,
    IOutgoingPacket,
    OutgoingPacketConstructor,
} from '@nitrodevco/nitro-api';
import {
    BinaryReader,
    BinaryWriter,
    Byte,
    EvaWireDataWrapper,
    NitroLogger,
    Short,
} from '@nitrodevco/nitro-api';
import {
    AuthenticationOKMessage,
    ClientHelloComposer,
    GetIncomingPackets,
    GetOutgoingPackets,
    SSOTicketComposer,
} from '@nitrodevco/nitro-packets';

import { droppedPackets, packetLog } from '../diagnostics/packetLog';
import { connectionScope } from '#base/lib/Scope';
import { TimerBag } from '#base/lib/TimerBag';
import type { Transport, TransportFactory } from './transport';
import { webSocketTransport } from './transport';

export type ConnectionPhase =
    | 'idle'
    | 'connecting'
    | 'authenticating'
    | 'awaitingHandlers'
    | 'ready'
    | 'reconnecting'
    | 'closed';

export type ConnectOptions = {
    socketUrl: string;
    production: string;
    ssoTicket?: string;
};

const MAX_RECONNECT_ATTEMPTS = 8;
const RECONNECT_BASE_DELAY_MS = 1_000;
const RECONNECT_MAX_DELAY_MS = 30_000;

/*
 * Close codes the server sends when reconnecting cannot possibly help
 * (turbo-cloud, Turbo.Primitives/Networking/SessionCloseReason.cs). The SSO
 * ticket is consumed by its first successful login, so replaying it after any
 * of these can only fail again — and the retry chain it would start is exactly
 * the population of never-authenticated sessions the server then has to sweep.
 * Every other code (1006 dropped, 1001 server restart, …) still reconnects.
 */
const TERMINAL_CLOSE_REASONS = new Map<number, string>([
    [4001, 'Logged in from another connection'],
    [4002, 'The session was never authenticated'],
    [4003, 'The login ticket was refused'],
    [4004, 'The hotel is full'],
]);

/*
 * Ceilings for the awaitingHandlers staging buffers. They only fill between
 * AuthenticationOK and setReady() — a window of one effect flush — so reaching
 * either means the handshake stalled and setReady() never ran. The cap turns
 * silent unbounded growth into one loud error and bounded memory.
 */
const MAX_PENDING_SERVER_MESSAGES = 4096;
const MAX_PENDING_CLIENT_MESSAGES = 1024;

/*
 * Ceiling for one EvaWire packet body: past this the four bytes we read are
 * garbage and the stream is desynced, not mid-packet.
 *
 * Taken from the emulator's own framing bounds (turbo-cloud,
 * Turbo.Networking/Configuration/NetworkingConfig.cs): it refuses any inbound
 * frame over 256 KiB and holds at most 1 MiB of unframed data per connection.
 * Its outbound side declares no cap, but server -> client sizes are known:
 * inventory arrives in 100-item fragments (Turbo.Inventory FurniPerFragment),
 * catalog pages, heightmaps and user lists are tens of KiB, and the only large
 * one is a room's floor item list — ~60 bytes minimum per item, so this leaves
 * headroom for ~16k items in a single room. Raise it against a measured packet,
 * not a guess: too high is not free, since the receive buffer recopies itself
 * per frame while a packet this size reassembles.
 *
 * Inclusive, matching the server's own `> _maxFrameBytes` check.
 */
const MAX_PACKET_BYTES = 1_048_576;

/*
 * The connection to the emulator, built around connection EPOCHS: each
 * (re)connection attempt increments `epoch`, and a new server session
 * resets connectionScope the moment it authenticates — so every scoped
 * store starts the new session clean while the UI stays mounted.
 *
 * An unexpected close triggers automatic reconnection with exponential
 * backoff (the stored SSO ticket is replayed; if the server refuses it the
 * retries exhaust and phase becomes 'closed' — retryNow() is the manual
 * escape hatch). dispose() is the only path that closes without retrying.
 *
 * The transport is injected (see transport.ts), so the whole client logic
 * can run headless against a fake server in tests.
 */
/* eslint-disable svelte/prefer-svelte-reactivity -- the packet registries and the listener table are wire plumbing: no view reads them, and a SvelteMap would make every dispatch a reactive read. */
export class SocketClient {
    phase: ConnectionPhase = $state('idle');
    epoch = $state(0);
    reconnectAttempt = $state(0);
    hasEverAuthenticated = $state(false);

    /* Why the server ended the session, when it said so — for the overlay's 'closed' card. */
    closeReason: string | undefined = $state(undefined);

    readonly isAuthenticated: boolean = $derived(
        this.phase === 'awaitingHandlers' || this.phase === 'ready',
    );
    readonly isReconnecting: boolean = $derived(this.phase === 'reconnecting');
    readonly isDisconnected: boolean = $derived(this.phase === 'closed');

    private opts: ConnectOptions | undefined;
    private transport: Transport | undefined;
    private transportOpen = false;
    private disposed = false;
    private wsBuffer: ArrayBuffer = new ArrayBuffer(0);
    private readonly timers = new TimerBag();
    private readonly listeners = new Map<
        IncomingPacketConstructor<object>,
        Array<(data: object) => void>
    >();
    private pendingClientMessages: IOutgoingPacket<object>[] = [];
    private pendingServerMessages: IMessageDataWrapper[] = [];
    private handshakeOverflowWarned = false;

    /*
     * A transport may open — and deliver — from inside its factory, before the
     * factory has handed back the object to write on (a replay harness feeding
     * a recorded session does exactly this). Packets composed in that window,
     * the handshake among them, wait here until the transport is in hand.
     */
    private preflightMessages: IOutgoingPacket<object>[] = [];

    private readonly incomingByHeader = new Map<
        number,
        IncomingPacketConstructor<object>
    >();
    private readonly incomingHeaderByCtor = new Map<
        IncomingPacketConstructor<object>,
        number
    >();
    private readonly outgoingHeaderByCtor = new Map<
        OutgoingPacketConstructor<object>,
        number
    >();

    constructor(
        private readonly transportFactory: TransportFactory = webSocketTransport,
    ) {
        for (const [header, ctor] of Object.entries(
            GetIncomingPackets() as Record<number, IncomingPacketConstructor<object>>,
        )) {
            this.incomingByHeader.set(Number(header), ctor);
            this.incomingHeaderByCtor.set(ctor, Number(header));
        }

        for (const [header, ctor] of Object.entries(
            GetOutgoingPackets() as Record<number, OutgoingPacketConstructor<object>>,
        )) {
            this.outgoingHeaderByCtor.set(ctor, Number(header));
        }

        // eslint-disable-next-line svelte/no-ignored-unsubscribe -- the client's own listener: it outlives every caller and dies with dispose()
        this.subscribe(AuthenticationOKMessage, () => {
            // a fresh session after a reconnect: clear session-scoped state
            // before any of the new session's data lands
            if (this.hasEverAuthenticated) connectionScope.reset();

            this.hasEverAuthenticated = true;
            this.phase = 'awaitingHandlers';
        });
    }

    connect(opts: ConnectOptions): void {
        if (this.disposed || this.opts) return;

        if (!opts.socketUrl || !opts.socketUrl.length) {
            NitroLogger.error('SocketClient: missing socketUrl');

            return;
        }

        this.opts = opts;
        this.openConnection();
    }

    /** Manual retry after reconnection gave up or the server said stop (phase 'closed'). */
    retryNow(): void {
        if (this.disposed || !this.opts) return;
        if (this.phase !== 'closed') return;

        this.timers.disposeAll();
        this.reconnectAttempt = 0;
        this.openConnection();
    }

    /*
     * The page is going away (pagehide): close NOW with a clean 1000 so the
     * server tears the session down at once, instead of discovering a corpse
     * by missed pings. Unlike dispose() this is revivable — a bfcache restore
     * calls retryNow() and gets a fresh epoch.
     */
    shutdown(): void {
        if (this.disposed) return;

        // the epoch moves first, so the closing socket's own onClose sees a
        // stale epoch and declines to start a reconnect chain (openConnection's
        // replace pattern)
        this.epoch += 1;
        this.timers.disposeAll();

        const transport = this.transport;

        this.resetTransportState();

        transport?.close(1000, 'Page unloading');

        this.phase = 'closed';
    }

    subscribe<T extends object>(
        packet: IncomingPacketConstructor<T>,
        handler: (data: T) => void,
    ): () => void {
        if (!this.incomingHeaderByCtor.has(packet)) {
            NitroLogger.error(
                'SocketClient',
                `Invalid listener: packet ${packet?.name ?? '(unknown)'} is not registered.`,
            );

            return () => {};
        }

        const key = packet as IncomingPacketConstructor<object>;
        const existing = this.listeners.get(key) ?? [];

        this.listeners.set(key, [...existing, handler as (data: object) => void]);

        return () => {
            const current = this.listeners.get(key) ?? [];
            const next = current.filter(x => x !== handler);

            if (next.length) this.listeners.set(key, next);
            else this.listeners.delete(key);
        };
    }

    send<T extends object>(...packets: IOutgoingPacket<T>[]): void {
        if (!packets?.length) return;

        if (this.phase === 'awaitingHandlers') {
            if (this.pendingClientMessages.length >= MAX_PENDING_CLIENT_MESSAGES) {
                this.warnHandshakeOverflow('outgoing');

                return;
            }

            this.pendingClientMessages.push(...packets);

            return;
        }

        this.sendRaw(...packets);
    }

    /*
     * Called once the ready-gated handlers are registered (MainView re-runs it
     * per epoch). Flushes both buffered directions in order: server packets
     * first, then client.
     */
    setReady(): void {
        if (this.phase !== 'awaitingHandlers') return;

        const pendingClient = this.pendingClientMessages;
        const pendingServer = this.pendingServerMessages;

        this.pendingServerMessages = [];
        this.pendingClientMessages = [];

        this.phase = 'ready';

        this.dispatchWrappers(pendingServer);
        this.sendRaw(...pendingClient);
    }

    dispose(): void {
        this.disposed = true;
        this.timers.disposeAll();

        const transport = this.transport;

        this.resetTransportState();

        transport?.close(1000, 'Client shutting down');

        this.phase = 'closed';
    }

    /*
     * Forgets the transport and everything staged for or against it — the
     * shared tail of close, dispose, shutdown and reconnect. Callers own their
     * own phase and epoch moves.
     */
    private resetTransportState(): void {
        this.transport = undefined;
        this.transportOpen = false;
        this.wsBuffer = new ArrayBuffer(0);
        this.pendingClientMessages = [];
        this.pendingServerMessages = [];
        this.preflightMessages = [];
        this.handshakeOverflowWarned = false;
    }

    private openConnection(): void {
        if (this.disposed || !this.opts) return;

        const opts = this.opts;
        const replaced = this.transport;

        this.resetTransportState();

        this.epoch += 1;
        this.phase = this.epoch === 1 ? 'connecting' : 'reconnecting';
        this.closeReason = undefined;

        const epoch = this.epoch;

        // closed only once the epoch has moved on, so the outgoing socket's
        // onClose sees a stale epoch and declines to start a reconnect chain
        // of its own
        replaced?.close(1000, 'Reconnecting');

        try {
            const transport = this.transportFactory(opts.socketUrl, {
                onOpen: () => {
                    if (this.disposed || this.epoch !== epoch) return;

                    this.transportOpen = true;
                    this.reconnectAttempt = 0;
                    this.phase = 'authenticating';

                    this.send(
                        new ClientHelloComposer({
                            production: opts.production,
                            platform: 'WEB',
                            clientPlatform: 0,
                            deviceCategory: 0,
                        }),
                    );

                    if (opts.ssoTicket && opts.ssoTicket.length)
                        this.send(
                            new SSOTicketComposer({
                                ssoTicket: opts.ssoTicket,
                                elapsedMilliseconds: Math.round(performance.now()),
                            }),
                        );
                },
                onMessage: data => {
                    if (this.disposed || this.epoch !== epoch) return;

                    if (this.wsBuffer.byteLength === 0) {
                        // steady state: the last message drained fully, so adopt
                        // this one without copying — the concat below exists
                        // only for packets that straddle messages
                        this.wsBuffer = data;
                    } else {
                        const array = new Uint8Array(
                            this.wsBuffer.byteLength + data.byteLength,
                        );

                        array.set(new Uint8Array(this.wsBuffer), 0);
                        array.set(new Uint8Array(data), this.wsBuffer.byteLength);

                        this.wsBuffer = array.buffer;
                    }

                    this.processBuffer();
                },
                onClose: (code, reason) => {
                    if (this.epoch !== epoch) return;

                    NitroLogger.warn('Socket closed:', code, reason);

                    this.transport = undefined;
                    this.transportOpen = false;
                    this.wsBuffer = new ArrayBuffer(0);
                    this.pendingClientMessages = [];
                    this.pendingServerMessages = [];

                    if (this.disposed) {
                        this.phase = 'closed';

                        return;
                    }

                    const terminal = TERMINAL_CLOSE_REASONS.get(code);

                    if (terminal) {
                        this.closeReason = reason.length ? reason : terminal;
                        this.phase = 'closed';

                        return;
                    }

                    this.scheduleReconnect();
                },
                onError: error => {
                    NitroLogger.error('Socket error:', error);
                },
            });

            this.transport = transport;

            const preflight = this.preflightMessages;

            this.preflightMessages = [];

            this.sendRaw(...preflight);
        } catch (err) {
            NitroLogger.error(err);
            this.scheduleReconnect();
        }
    }

    private scheduleReconnect(): void {
        if (this.reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
            this.phase = 'closed';

            return;
        }

        this.reconnectAttempt += 1;
        this.phase = 'reconnecting';

        const backoff = Math.min(
            RECONNECT_BASE_DELAY_MS * 2 ** (this.reconnectAttempt - 1),
            RECONNECT_MAX_DELAY_MS,
        );

        // half-open jitter (50–100% of the backoff): a server restart drops
        // every client in the same instant, and without this they would all
        // knock again in the same instant too
        const delay = Math.round(backoff * (0.5 + Math.random() * 0.5));

        NitroLogger.warn(
            `Socket reconnect attempt ${this.reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS} in ${delay}ms`,
        );

        this.timers.timeout(() => this.openConnection(), delay);
    }

    private sendRaw<T extends object>(...packets: IOutgoingPacket<T>[]): void {
        if (!packets?.length) return;

        if (!this.transportOpen) return;

        // open, but the factory has not returned the transport yet
        if (!this.transport) {
            this.preflightMessages.push(...packets);

            return;
        }

        for (const outgoing of packets) {
            try {
                const ctor = outgoing.constructor as OutgoingPacketConstructor<object>;
                const name = ctor.name;
                const header = this.outgoingHeaderByCtor.get(ctor);

                if (header == null) {
                    NitroLogger.packets('UnknownOutgoing', name);

                    continue;
                }

                const message = outgoing.compose();
                const encoded = this.encode(header, message);

                if (!encoded) continue;

                packetLog.record('out', header, name);
                NitroLogger.packets('OutgoingComposer', header, name, message);

                this.transport.send(encoded.getBuffer());
            } catch (e) {
                NitroLogger.error(e);
            }
        }
    }

    private processBuffer(): void {
        try {
            if (this.wsBuffer.byteLength === 0) return;

            this.dispatchWrappers(this.decodeWrappers());
        } catch (err) {
            NitroLogger.error(err);
        }
    }

    private dispatchWrappers(wrappers: IMessageDataWrapper[]): void {
        for (let index = 0; index < wrappers.length; index++) {
            if (this.phase === 'awaitingHandlers') {
                if (this.pendingServerMessages.length >= MAX_PENDING_SERVER_MESSAGES) {
                    this.warnHandshakeOverflow('incoming');

                    return;
                }

                this.pendingServerMessages.push(...wrappers.slice(index));

                return;
            }

            this.processWrapper(wrappers[index]);
        }
    }

    /** Once per connection: a full staging buffer means setReady() never ran and traffic is now being dropped. */
    private warnHandshakeOverflow(direction: 'incoming' | 'outgoing'): void {
        if (this.handshakeOverflowWarned) return;

        this.handshakeOverflowWarned = true;

        NitroLogger.error(
            `SocketClient: the ${direction} handshake buffer overflowed — setReady() never ran; dropping traffic`,
        );
    }

    private processWrapper(wrapper: IMessageDataWrapper): void {
        try {
            const ctor = this.incomingByHeader.get(wrapper.header);

            packetLog.record('in', wrapper.header, ctor?.name ?? '(unknown)');

            if (!ctor) {
                droppedPackets.record(wrapper.header, undefined);

                return;
            }

            const handlers = this.listeners.get(ctor);

            if (!handlers?.length) {
                droppedPackets.record(wrapper.header, ctor.name);

                return;
            }

            const parsed = new ctor().parse(wrapper);

            for (const handle of handlers) handle(parsed);
        } catch (err) {
            NitroLogger.error(err);
        }
    }

    private decodeWrappers(): IMessageDataWrapper[] {
        const wrappers: IMessageDataWrapper[] = [];

        if (!this.wsBuffer || !this.wsBuffer.byteLength) return wrappers;

        const reader = new BinaryReader(this.wsBuffer);

        let consumed = 0;

        try {
            while (this.wsBuffer.byteLength - consumed >= 4) {
                const length = reader.readInt();

                /*
                 * Too small to hold a header, negative (readInt is signed), or
                 * past the ceiling: not a length. EvaWire has no resync marker,
                 * so there is nothing to skip forward to — drop the buffer and
                 * close, and return rather than break, because the trailing
                 * slice() below would otherwise put the garbage back.
                 */
                if (length < 2 || length > MAX_PACKET_BYTES) {
                    NitroLogger.error(`Socket: Malformed packet length: ${length}`);

                    this.wsBuffer = new ArrayBuffer(0);
                    this.transport?.close();

                    return wrappers;
                }

                // the body has not all arrived yet: leave it buffered for the next frame
                if (length > reader.remaining()) break;

                const extracted = reader.readBytes(length);

                wrappers.push(new EvaWireDataWrapper(extracted.readShort(), extracted));

                consumed += length + 4;
            }
        } catch (err) {
            NitroLogger.error(err);
        }

        if (consumed) this.wsBuffer = this.wsBuffer.slice(consumed);

        return wrappers;
    }

    private encode(
        header: number,
        messages: (number | string | boolean | Byte | Short | ArrayBuffer)[],
    ): IBinaryWriter {
        const writer = new BinaryWriter();

        // length prefix, patched once the body size is known — one buffer, not
        // a second writer copying the whole packet just to put four bytes first
        writer.writeInt(0);
        writer.writeShort(header);

        for (const value of messages) {
            let type: string = typeof value;

            if (type === 'object') {
                if (value === null) type = 'null';
                else if (value instanceof Byte) type = 'byte';
                else if (value instanceof Short) type = 'short';
                else if (value instanceof ArrayBuffer) type = 'arraybuffer';
            }

            switch (type) {
                case 'undefined':
                case 'null':
                    writer.writeShort(0);
                    break;
                case 'byte':
                    writer.writeByte((value as Byte).value);
                    break;
                case 'short':
                    writer.writeShort((value as Short).value);
                    break;
                case 'number':
                    writer.writeInt(value as number);
                    break;
                case 'boolean':
                    writer.writeByte(value ? 1 : 0);
                    break;
                case 'string':
                    if (!value) writer.writeShort(0);
                    else writer.writeString(value as string, true);
                    break;
                case 'arraybuffer':
                    writer.writeBytes(value as ArrayBuffer);
                    break;
            }
        }

        const end = writer.position;

        writer.position = 0;
        writer.writeInt(end - 4);
        writer.position = end;

        return writer;
    }
}

export const socket = new SocketClient();

if (import.meta.hot) {
    /*
     * The socket singleton cannot survive a hot swap: a replaced module would
     * strand this instance's live WebSocket and reconnect timers as an
     * invisible second session fighting the new one for the login. Invalidate
     * every hot update so an edit here reloads the page instead — pagehide
     * then closes the socket cleanly on the way out (App.svelte).
     */
    import.meta.hot.accept(() => {
        import.meta.hot?.invalidate();
    });
}
