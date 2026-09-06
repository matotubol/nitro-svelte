/** Geometry and impulses from AS3 ChatFlowStage / ChatBubbleSimulationEntity. */
export type ChatCollider = {
    x: number;
    y: number;
    width: number;
    height: number;
    wideOffset: number;
    fullHeight: boolean;
};

type Rect = { x: number; y: number; width: number; height: number };
const intersects = (a: Rect, b: Rect): boolean =>
    a.width > 0 &&
    b.width > 0 &&
    a.height > 0 &&
    b.height > 0 &&
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;

function wideRect(bubble: ChatCollider, lineByLine: boolean): Rect {
    if (!lineByLine && bubble.width >= 240) return bubble;
    return {
        x: bubble.x + (lineByLine ? -2500 : bubble.wideOffset),
        y: bubble.y,
        width: lineByLine ? bubble.width + 5000 : 240,
        height: bubble.height * (bubble.fullHeight ? 1 : 0.5),
    };
}

export function attraction(
    a: ChatCollider,
    b: ChatCollider,
    coefficient = 1,
    maximum = 100,
): number {
    const delta = b.x + b.width / 2 - (a.x + a.width / 2);
    const distance = Math.abs(delta);
    if (distance > 380 || distance < 1) return 0;
    return Math.sign(delta) * Math.min(distance, coefficient / distance, maximum);
}

/** Ordered oldest first. Accumulate all pair impulses before moving any entity. */
export function solveCollisions(
    bubbles: readonly ChatCollider[],
    lineByLine: boolean,
): void {
    for (let iteration = 0; iteration < 20; iteration++) {
        const impulses = bubbles.map(() => ({ x: 0, y: 0 }));
        let collided = false;
        for (let first = 0; first < bubbles.length; first++) {
            for (let second = first + 1; second < bubbles.length; second++) {
                const a = bubbles[first];
                const b = bubbles[second];
                const visualHit = intersects(a, b);
                if (
                    !visualHit &&
                    !intersects(wideRect(a, lineByLine), wideRect(b, lineByLine))
                )
                    continue;
                collided = true;
                const sameY = Math.trunc(a.y) === Math.trunc(b.y);
                const top = a.y <= b.y ? first : second;
                const bottom = top === first ? second : first;
                if (lineByLine) {
                    impulses[sameY ? first : top].y -= sameY
                        ? wideRect(a, true).height
                        : (visualHit
                              ? bubbles[top].height
                              : wideRect(bubbles[top], true).height) +
                          bubbles[top].y -
                          bubbles[bottom].y +
                          1;
                } else {
                    const left = a.x <= b.x ? first : second;
                    const right = left === first ? second : first;
                    const l = wideRect(bubbles[left], false);
                    const r = wideRect(bubbles[right], false);
                    const sideways = Math.abs(l.x + l.width - r.x) / 2;
                    if (sideways <= 15) {
                        impulses[left].x -= sideways;
                        impulses[right].x += sideways + 1;
                    } else {
                        impulses[sameY ? first : top].y -= sameY
                            ? a.height
                            : bubbles[top].y +
                              bubbles[top].height -
                              bubbles[bottom].y +
                              1;
                    }
                }
            }
        }
        if (!collided) return;
        bubbles.forEach((bubble, index) => {
            bubble.x += impulses[index].x * 0.9;
            bubble.y += Math.max(impulses[index].y, -8);
        });
    }
}
