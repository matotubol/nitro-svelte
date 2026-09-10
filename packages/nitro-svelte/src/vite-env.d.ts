/// <reference types="vite/client" />

declare global {
    interface Window {
        NitroConfig: Record<string, unknown>;
    }
}

export {};
