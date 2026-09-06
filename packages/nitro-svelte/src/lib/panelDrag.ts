import { on } from 'svelte/events';

/** Capture header drags without intercepting embedded controls. */
export function startPanelDrag(
    event: PointerEvent,
    move: (deltaX: number, deltaY: number) => void,
): void {
    if (event.button !== 0) return;
    if (
        (event.target as HTMLElement | null)?.closest(
            'button, input, label, select, textarea',
        )
    )
        return;

    const header = event.currentTarget as HTMLElement;
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    header.setPointerCapture(pointerId);

    const offMove = on(header, 'pointermove', next => {
        if (next.pointerId === pointerId)
            move(next.clientX - startX, next.clientY - startY);
    });
    const stop = (next: PointerEvent) => {
        if (next.pointerId !== pointerId) return;
        offMove();
        offUp();
        offCancel();
        offLost();
    };
    const offUp = on(header, 'pointerup', stop);
    const offCancel = on(header, 'pointercancel', stop);
    const offLost = on(header, 'lostpointercapture', stop);
}
