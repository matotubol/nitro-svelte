/*
 * Transport seam. SocketClient never touches WebSocket directly — it asks a
 * TransportFactory for a connection. Production uses webSocketTransport; tests
 * and replay harnesses inject a fake that feeds recorded packet fixtures.
 */
export type TransportHandlers = {
    onOpen: () => void;
    onMessage: (data: ArrayBuffer) => void;
    onClose: (code: number, reason: string) => void;
    onError: (error: unknown) => void;
};

export type Transport = {
    send: (data: ArrayBuffer) => void;
    close: (code?: number, reason?: string) => void;
};

export type TransportFactory = (url: string, handlers: TransportHandlers) => Transport;

export const webSocketTransport: TransportFactory = (url, handlers) => {
    const ws = new WebSocket(url);

    ws.binaryType = 'arraybuffer';
    ws.onopen = () => handlers.onOpen();
    ws.onmessage = (event: MessageEvent<ArrayBuffer>) => handlers.onMessage(event.data);
    ws.onclose = (event: CloseEvent) => handlers.onClose(event.code, event.reason);
    ws.onerror = (event: Event) => handlers.onError(event);

    return {
        send: data => {
            if (ws.readyState === WebSocket.OPEN) ws.send(data);
        },
        close: (code, reason) => ws.close(code, reason),
    };
};
