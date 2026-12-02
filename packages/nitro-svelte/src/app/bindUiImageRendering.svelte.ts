import { uiImageRendering } from '#base/lib/displayDensity';

/** Publish the UI sampling policy while the full client or a review page is mounted. */
export function bindUiImageRendering() {
    $effect(() => {
        const style = document.documentElement.style;
        style.setProperty('--ui-image-rendering', uiImageRendering());
        return () => style.removeProperty('--ui-image-rendering');
    });
}
