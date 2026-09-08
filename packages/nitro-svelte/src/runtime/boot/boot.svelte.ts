import { NitroLogger } from '@nitrodevco/nitro-api';

import { socket } from '#base/runtime/net/socket.svelte';
import { config } from '#base/runtime/config/config.state.svelte';
import { installPixiDevtools } from '#base/runtime/diagnostics/pixiDevtools';
import { getPixelRatio } from '#base/lib/getPixelRatio';
import { TimerBag } from '#base/lib/TimerBag';
import {
    initEngine,
    loadAvatarAssets,
    loadConfig,
    loadFurnitureData,
    loadLocalization,
    loadProductData,
} from './loaders';

export type BootPhase = 'idle' | 'config' | 'engine' | 'connecting' | 'failed';

export type GameDataStream = 'avatars' | 'localization' | 'furniture' | 'products';

const STREAM_ATTEMPTS = 3;
const STREAM_RETRY_BASE_MS = 2_000;

/*
 * The app lifecycle as one state machine — see CONTRIBUTION.md "Runtime integration" for what gates
 * what. `isReady` keys on the sticky hasEverAuthenticated, so MainView stays mounted
 * through reconnects. start() is idempotent, and so safe under HMR re-mounts.
 */
class BootController {
    phase: BootPhase = $state('idle');
    error: string | undefined = $state(undefined);
    isAvatarReady = $state(false);
    /** the avatar stream finished, successfully or not — what reveal gates wait on */
    isAvatarSettled = $state(false);
    /** streams that exhausted their retries; the shell surfaces these with a Retry */
    dataErrors: GameDataStream[] = $state([]);

    readonly isReady: boolean = $derived(
        this.phase === 'connecting' && socket.hasEverAuthenticated,
    );

    // boot lives for the page, so its retry-backoff timers do too
    private timers = new TimerBag();

    private streamThunks: Record<GameDataStream, () => Promise<void>> = {
        avatars: async () => {
            if (!(await loadAvatarAssets()))
                throw new Error('avatar assets did not finish loading');

            this.isAvatarReady = true;
        },
        localization: loadLocalization,
        furniture: loadFurnitureData,
        products: loadProductData,
    };

    async start(beforeEngine: () => void): Promise<void> {
        if (this.phase !== 'idle') return;

        try {
            this.phase = 'config';
            await this.timed('config', loadConfig);

            // The application prepares domain state after config and before engine startup.
            beforeEngine();

            this.phase = 'engine';
            await this.timed('engine', () =>
                initEngine(
                    Math.floor(window.innerWidth),
                    Math.floor(window.innerHeight),
                    getPixelRatio(),
                ),
            );

            // dev-only diagnostics: needs the live renderer, so after engine init;
            // re-arms itself across device restarts via 'device-restored'
            installPixiDevtools();

            const socketUrl = config.getString('socket.url');

            if (!socketUrl)
                throw new Error('Missing socket.url — configuration failed to load');

            this.phase = 'connecting';
            socket.connect({
                socketUrl,
                production: config.getString('production.version') ?? '',
                ssoTicket:
                    new URLSearchParams(window.location.search).get('sso') ?? undefined,
            });

            // heavy game data streams in the background; per-domain readiness
            // flags gate the features that actually need it
            this.streamGameData().catch(err =>
                NitroLogger.error('Game data streaming failed', err),
            );
        } catch (err) {
            NitroLogger.error(err);

            this.phase = 'failed';
            this.error = err instanceof Error ? err.message : String(err);
        }
    }

    /*
     * Each stream flips ITS OWN readiness flag the moment that stream lands, and
     * is timed separately so nitroDebug.boot() shows which one is slow.
     *
     * These must not be awaited together: furnidata is the heaviest download of
     * the four by far, and one shared await would hold avatar rendering (the
     * toolbar face, every avatar in the room) behind thousands of furniture rows
     * that have nothing to do with it. retryingStream never rejects — a stream
     * that exhausts its retries lands in dataErrors instead of stranding the
     * flags of the other three.
     */
    private async streamGameData(): Promise<void> {
        const avatars = this.retryingStream('avatars').finally(() => {
            this.isAvatarSettled = true;
        });

        await Promise.all([
            avatars,
            this.retryingStream('localization'),
            this.retryingStream('furniture'),
            this.retryingStream('products'),
        ]);
    }

    /** Re-runs every stream that previously exhausted its retries. */
    async retryFailedStreams(): Promise<void> {
        const failed = this.dataErrors;

        this.dataErrors = [];

        await Promise.all(failed.map(name => this.retryingStream(name)));
    }

    private async retryingStream(name: GameDataStream): Promise<void> {
        for (let attempt = 1; ; attempt++) {
            try {
                await this.timed(`gamedata:${name}`, this.streamThunks[name]);

                return;
            } catch (err) {
                if (attempt >= STREAM_ATTEMPTS) {
                    NitroLogger.error(
                        `Game data stream '${name}' failed after ${attempt} attempts`,
                        err,
                    );

                    this.dataErrors = [...this.dataErrors, name];

                    return;
                }

                await this.delay(STREAM_RETRY_BASE_MS * 2 ** (attempt - 1));
            }
        }
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => {
            this.timers.timeout(resolve, ms);
        });
    }

    private async timed<T>(name: string, fn: () => Promise<T>): Promise<T> {
        const mark = `nitro:boot:${name}`;

        performance.mark(`${mark}:start`);

        try {
            return await fn();
        } finally {
            performance.mark(`${mark}:end`);
            performance.measure(mark, `${mark}:start`, `${mark}:end`);
        }
    }
}

export const boot = new BootController();
