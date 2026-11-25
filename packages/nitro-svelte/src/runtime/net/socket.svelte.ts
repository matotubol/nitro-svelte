import type {
    IMessageDataWrapper,
    IncomingPacketConstructor,
    IOutgoingPacket,
    OutgoingPacketConstructor,
} from '@nitrodevco/nitro-api';
import { NitroLogger } from '@nitrodevco/nitro-api';
import {
    AuthenticationOKMessage,
    ClientHelloComposer,
    LatencyPingRequestComposer,
    ReconnectComposer,
    ReconnectTokenMessage,
    SSOTicketComposer,
} from '@nitrodevco/nitro-packets';

import { droppedPackets, packetLog } from '#base/runtime/diagnostics/packetLog';
import { connectionScope } from '#base/runtime/session/scopes';
import { TimerBag } from '#base/lib/TimerBag';
import {
    AUTH_FAILED_CLOSE_CODES,
    describeClose,
    isTerminalClose,
    MAX_RECONNECT_ATTEMPTS,
    reconnectDelay,
    TOKEN_RETRYABLE_CLOSE_CODES,
} from './closePolicy';
import {
    clientHello,
    handshakeCredential,
    readStoredToken,
    stripSpentTicketFromUrl,
    writeStoredToken,
} from './handshake';
import { LivenessWatchdog } from './liveness';
import {
    incomingHeaderOf,
    incomingPacketFor,
    outgoingHeaderOf,
} from './packetRegistry';
import type { Transport, TransportFactory } from './transport';
import { webSocketTransport } from './transport';
import { appendBytes, decodePackets, encodePacket } from './wireCodec';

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

/*
 * Ceilings for the awaitingHandlers staging buffers. They only fill between
 * AuthenticationOK and setReady() — a window of one effect flush — so reaching
 * either means the handshake stalled and setReady() never ran. The cap turns
 * silent unbounded growth into one loud error and bounded memory.
 */
const MAX_PENDING_SERVER_MESSAGES = 4096;
const MAX_PENDING_CLIENT_MESSAGES = 1024;

/*
 * The connection to the emulator, built around connection EPOCHS: each
 * (re)connection attempt increments `epoch`, and a new server session
 * resets connectionScope the moment it authenticates — so every scoped
 * store starts the new session clean while the UI stays mounted.
 *
 * An unexpected close triggers automatic reconnection with exponential
 * backoff (closePolicy.ts). Each attempt authenticates token-first
 * (handshake.ts): the reconnect token the server issued after the last
 * successful auth (4051, rotated every time) is redeemed in place of the
 * spent SSO ticket; with no token in hand the ticket is replayed as a last
 * resort, and a refusal is a terminal 4003 with phase 'closed' — retryNow()
 * is the manual escape hatch. dispose() is the only path that closes without
 * retrying. The liveness watchdog (liveness.ts) turns a half-open socket
 * into an ordinary close.
 *
 * The transport is injected (see transport.ts), so the whole client logic
 * can run headless against a fake server in tests.
 */
/* eslint-disable svelte/prefer-svelte-reactivity -- the listener table is wire plumbing: no view reads it, and a SvelteMap would make every dispatch a reactive read. */
export class SocketClient {
    phase: ConnectionPhase = $state('idle');
    epoch = $state(0);
    reconnectAttempt = $state(0);
    hasEverAuthenticated = $state(false);

    /* Why the server ended the session, when it said so — for the overlay's 'closed' card. */
    closeReason: string | undefined = $state(undefined);

    /* The terminal close code itself: 4001 (displaced) draws a different card. */
    closeCode: number | undefined = $state(undefined);

    readonly isAuthenticated: boolean = $derived(
        this.phase === 'awaitingHandlers' || this.phase === 'ready',
    );
    readonly isReconnecting: boolean = $derived(this.phase === 'reconnecting');
    readonly isDisconnected: boolean = $derived(this.phase === 'closed');

    /*
     * Displaced by a second login (4001). Its rotation killed this tab's token,
     * so a retry from here is a guaranteed dead end — the overlay offers a
     * refresh instead of the Try again button.
     */
    readonly isDisplaced: boolean = $derived(this.closeCode === 4001);

    private opts: ConnectOptions | undefined;

    get serverUrl(): string | undefined {
        return this.opts?.socketUrl;
    }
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
     * The live reconnect token — in-memory mirror of the sessionStorage slot,
     * seeded from it so a same-tab reload redeems the previous session.
     * Rotated on every 4051, cleared on any auth-failed close.
     */
    private reconnectToken: string | undefined = readStoredToken();
    private tokenRetryCount = 0;

    // judges only a ready, open connection; its probe is an ordinary send and
    // its verdict an ordinary close, so it owns no transport knowledge
    private readonly watchdog = new LivenessWatchdog({
        isActive: () => !this.disposed && this.phase === 'ready' && this.transportOpen,
        onProbe: requestId => this.send(new LatencyPingRequestComposer({ requestId })),
        onDead: () => this.declareDead(),
    });

    /*
     * A transport may open — and deliver — from inside its factory, before the
     * factory has handed back the object to write on (a replay harness feeding
     * a recorded session does exactly this). Packets composed in that window,
     * the handshake among them, wait here until the transport is in hand.
     */
    private preflightMessages: IOutgoingPacket<object>[] = [];

    constructor(
        private readonly transportFactory: TransportFactory = webSocketTransport,
    ) {
        // eslint-disable-next-line svelte/no-ignored-unsubscribe -- the client's own listener: it outlives every caller and dies with dispose()
        this.subscribe(AuthenticationOKMessage, () => {
            // a fresh session after a reconnect: clear session-scoped state
            // before any of the new session's data lands
            if (this.hasEverAuthenticated) connectionScope.reset();

            this.hasEverAuthenticated = true;
            this.phase = 'awaitingHandlers';
            this.tokenRetryCount = 0;

            // the URL's ticket is spent now; an F5 must redeem the token instead
            stripSpentTicketFromUrl();
        });

        // eslint-disable-next-line svelte/no-ignored-unsubscribe -- the client's own listener: it outlives every caller and dies with dispose()
        this.subscribe(ReconnectTokenMessage, data => {
            // rotation: the previous token died the moment this arrived
            this.reconnectToken = data.token;
            writeStoredToken(data.token);
        });
    }

    connect(opts: ConnectOptions): void {
        if (this.disposed || this.opts) return;

        if (!opts.socketUrl || !opts.socketUrl.length) {
            NitroLogger.error('SocketClient: missing socketUrl');

            return;
        }

        // An explicit ticket starts a new login and may belong to another player.
        // Discard the previous login before opening the transport; tokens issued
        // by this login still take priority on subsequent automatic reconnects.
        if (opts.ssoTicket) this.clearReconnectToken();

        this.opts = opts;
        this.openConnection();
    }

    /** Manual retry after reconnection gave up or the server said stop (phase 'closed'). */
    retryNow(): void {
        if (this.disposed || !this.opts) return;
        if (this.phase !== 'closed') return;

        this.timers.disposeAll();
        this.reconnectAttempt = 0;
        this.tokenRetryCount = 0;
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
        this.watchdog.stop();

        const transport = this.transport;

        this.resetTransportState();

        transport?.close(1000, 'Page unloading');

        this.phase = 'closed';
    }

    /*
     * Tab returned to the foreground: probe NOW, so a socket that died while
     * the tab was hidden (silent abort — no close frame ever) is detected in
     * ~WATCHDOG_PROBE_TIMEOUT_MS instead of never. A live server answers with
     * one cheap echo and nothing else happens.
     */
    probeLiveness(): void {
        this.watchdog.probeNow(Date.now());
    }

    subscribe<T extends object>(
        packet: IncomingPacketConstructor<T>,
        handler: (data: T) => void,
    ): () => void {
        const key = packet as IncomingPacketConstructor<object>;

        if (incomingHeaderOf(key) === undefined) {
            // an import cycle can hand over an undefined class at module-eval time: log, never throw
            const name = (key as IncomingPacketConstructor<object> | undefined)?.name;

            NitroLogger.error(
                'SocketClient',
                `Invalid listener: packet ${name ?? '(unknown)'} is not registered.`,
            );

            return () => {};
        }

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
        if (!packets.length) return;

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
        this.watchdog.stop();

        const transport = this.transport;

        this.resetTransportState();

        transport?.close(1000, 'Client shutting down');

        this.phase = 'closed';
    }

    /** Drops the token everywhere it lives: the mirror and the per-tab store. */
    private clearReconnectToken(): void {
        this.reconnectToken = undefined;
        writeStoredToken(undefined);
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
        this.watchdog.forgetProbe();
    }

    /*
     * A half-open socket: readyState says OPEN, sends go nowhere, and the
     * close frame that would end it is never coming. Drop it locally and hand
     * the aftermath to the ordinary reconnect/close machinery.
     */
    private declareDead(): void {
        NitroLogger.warn(
            'Socket watchdog: no traffic despite a ping probe — declaring the connection dead',
        );

        // the epoch moves first so the zombie socket's eventual onClose sees a
        // stale epoch and stands down (shutdown's replace pattern)
        this.epoch += 1;

        const transport = this.transport;

        this.resetTransportState();

        transport?.close(1000, 'Liveness probe timed out');

        this.scheduleReconnect();
    }

    /** ClientHello, then the credential handshake.ts chose for this epoch. */
    private sendHandshake(opts: ConnectOptions): void {
        this.send(new ClientHelloComposer(clientHello(opts.production)));

        const credential = handshakeCredential(this.reconnectToken, opts.ssoTicket);

        if (credential.kind === 'token')
            this.send(new ReconnectComposer(credential.params));
        else if (credential.kind === 'ticket')
            this.send(new SSOTicketComposer(credential.params));
    }

    private openConnection(): void {
        if (this.disposed || !this.opts) return;

        this.watchdog.arm();

        const opts = this.opts;
        const replaced = this.transport;

        this.resetTransportState();

        this.epoch += 1;
        this.phase = this.epoch === 1 ? 'connecting' : 'reconnecting';
        this.closeReason = undefined;
        this.closeCode = undefined;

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
                    this.watchdog.noteInbound(Date.now());
                    this.phase = 'authenticating';

                    this.sendHandshake(opts);
                },
                onMessage: data => {
                    if (this.disposed || this.epoch !== epoch) return;

                    this.watchdog.noteInbound(Date.now());
                    this.wsBuffer = appendBytes(this.wsBuffer, data);
                    this.processBuffer();
                },
                onClose: (code, reason) => {
                    if (this.epoch !== epoch) return;

                    this.handleClose(code, reason);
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

    /** The live socket closed: terminal per closePolicy.ts, or one more link in the backoff chain. */
    private handleClose(code: number, reason: string): void {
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

        // the credential this tab held is dead; a reload must not replay it
        if (AUTH_FAILED_CLOSE_CODES.has(code)) this.clearReconnectToken();

        if (
            isTerminalClose(
                code,
                this.reconnectToken !== undefined,
                this.tokenRetryCount,
            )
        ) {
            this.closeReason = describeClose(code, reason);
            this.closeCode = code;
            this.phase = 'closed';

            return;
        }

        if (TOKEN_RETRYABLE_CLOSE_CODES.has(code)) this.tokenRetryCount += 1;

        this.scheduleReconnect();
    }

    private scheduleReconnect(): void {
        if (this.reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
            this.phase = 'closed';

            return;
        }

        this.reconnectAttempt += 1;
        this.phase = 'reconnecting';

        const delay = reconnectDelay(this.reconnectAttempt);

        NitroLogger.warn(
            `Socket reconnect attempt ${this.reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS} in ${delay}ms`,
        );

        this.timers.timeout(() => this.openConnection(), delay);
    }

    private sendRaw<T extends object>(...packets: IOutgoingPacket<T>[]): void {
        if (!packets.length) return;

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
                const header = outgoingHeaderOf(ctor);

                if (header == null) {
                    NitroLogger.packets('UnknownOutgoing', name);

                    continue;
                }

                const message = outgoing.compose();
                const encoded = encodePacket(header, message);

                packetLog.record('out', header, name);
                NitroLogger.packets('OutgoingComposer', header, name, message);

                this.transport.send(encoded);
            } catch (e) {
                NitroLogger.error(e);
            }
        }
    }

    private processBuffer(): void {
        try {
            if (this.wsBuffer.byteLength === 0) return;

            const { wrappers, consumed, malformed } = decodePackets(this.wsBuffer);

            if (malformed) {
                // nothing to resync to: drop the buffer and close, and only then
                // deliver what framed cleanly ahead of the garbage
                this.wsBuffer = new ArrayBuffer(0);
                this.transport?.close();
            } else if (consumed) {
                this.wsBuffer = this.wsBuffer.slice(consumed);
            }

            this.dispatchWrappers(wrappers);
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
            const ctor = incomingPacketFor(wrapper.header);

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
