import { connectionScope } from '#base/runtime/session/scopes';
import { windows } from './windows.state.svelte';

type Destination = 'INVENTORY' | 'MEMENU';
const targets = new Map<Destination, (image: HTMLImageElement) => void>();

export function flyToToolbar(image: HTMLImageElement, destination: Destination): void {
    targets.get(destination)?.(image);
}

/** The mounted toolbar slot owns both the travelling picture and its landing bounce. */
export function toolbarMotion(node: HTMLElement, id: string) {
    if (id !== 'INVENTORY' && id !== 'MEMENU') return;
    let flight: Animation | undefined;
    let bounce: Animation | undefined;
    let picture: HTMLImageElement | undefined;

    function clear() {
        if (flight) {
            flight.onfinish = null;
            flight.cancel();
        }
        bounce?.cancel();
        picture?.remove();
        flight = undefined;
        bounce = undefined;
        picture = undefined;
    }

    function play(image: HTMLImageElement) {
        if (
            node.inert ||
            !image.isConnected ||
            !image.complete ||
            !image.naturalWidth ||
            matchMedia('(prefers-reduced-motion: reduce)').matches
        )
            return;
        const source = image.getBoundingClientRect();
        const target = node.getBoundingClientRect();
        if (!source.width || !source.height || !target.width || !target.height) return;
        clear();
        const dx = target.left - source.left + (target.width - source.width) / 2;
        const dy = target.top - source.top + (target.height - source.height) / 2;
        const duration = Math.max(0, 500 - 25000 / Math.hypot(dx, dy));
        picture = new Image();
        picture.src = image.currentSrc || image.src;
        picture.alt = '';
        picture.className = 'pixel-art pointer-events-none fixed object-contain';
        Object.assign(picture.style, {
            left: source.left + 'px',
            top: source.top + 'px',
            width: source.width + 'px',
            height: source.height + 'px',
            zIndex: String(windows.tooltipZIndex),
        });
        document.body.append(picture);
        flight = picture.animate(
            Array.from({ length: 17 }, (_, i) => {
                const t = i / 16;
                const y = dy * t - 400 * t * (1 - t);
                return { transform: `translate(${dx * t}px, ${y}px)` };
            }),
            duration,
        );
        flight.onfinish = () => {
            picture?.remove();
            picture = undefined;
            flight = undefined;
            bounce = node.animate(
                [
                    { translate: '0 0' },
                    { translate: '0 -12px', offset: 0.35 },
                    { translate: '0 0' },
                ],
                { duration: 400, easing: 'ease-out' },
            );
        };
    }

    const release = connectionScope.onReset(clear);
    targets.set(id, play);
    return {
        destroy() {
            release();
            if (targets.get(id) === play) targets.delete(id);
            clear();
        },
    };
}
