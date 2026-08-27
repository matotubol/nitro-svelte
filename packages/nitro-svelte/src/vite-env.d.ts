/// <reference types="vite/client" />

declare global {
    interface Window {
        NitroConfig: Record<string, unknown>;
        NitroParsedConfig: Record<string, unknown>;
    }
}

export {};
