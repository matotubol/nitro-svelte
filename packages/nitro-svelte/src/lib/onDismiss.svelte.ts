import { on } from 'svelte/events';

export type DismissReason = 'outside' | 'escape';

/*
 * Dismiss-on-outside-interaction for popups. Must be called during component init.
 *
 * `inside` must include the popup AND its trigger, so pressing the trigger while open
 * reaches its own toggle instead of being eaten as an outside dismiss; elements may be
 * undefined while a component is still mounting.
 *
 * pointerdown in the capture phase, not click: native menus close on press, it fires
 * before focus moves, and a deeper stopPropagation() cannot strand an open popup.
 */
export const onDismiss = (
    isOpen: () => boolean,
    inside: () => (HTMLElement | null | undefined)[],
    dismiss: (reason: DismissReason) => void,
): void => {
    $effect(() => {
        if (!isOpen()) return;

        const isInside = (event: Event): boolean => {
            const path = event.composedPath();

            return inside().some(element => !!element && path.includes(element));
        };

        const handlePointerDown = (event: PointerEvent) => {
            if (isInside(event)) return;

            dismiss('outside');
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;

            dismiss('escape');
        };

        const offPointerDown = on(document, 'pointerdown', handlePointerDown, {
            capture: true,
        });
        const offKeyDown = on(document, 'keydown', handleKeyDown);

        return () => {
            offPointerDown();
            offKeyDown();
        };
    });
};
