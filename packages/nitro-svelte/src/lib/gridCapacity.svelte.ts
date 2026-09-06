/** Read the column count chosen by CSS auto-fill, without duplicating its sizing formula. */
export function gridCapacity(element: () => HTMLElement | undefined) {
    let columns = $state(0);
    $effect(() => {
        const grid = element();
        if (!grid) return;
        const measure = () => {
            const tracks = getComputedStyle(grid).gridTemplateColumns.split(' ');
            // CSS still creates one minimum-size track when the container is too narrow.
            columns =
                grid.scrollWidth > grid.clientWidth
                    ? 0
                    : tracks.filter(track => track !== 'none').length;
        };
        const observer = new ResizeObserver(measure);
        observer.observe(grid);
        measure();
        return () => observer.disconnect();
    });
    return {
        get columns() {
            return columns;
        },
    };
}
