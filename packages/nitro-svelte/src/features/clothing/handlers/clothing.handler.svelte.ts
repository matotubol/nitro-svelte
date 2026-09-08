import { FigureSetIdsEventMessage } from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { clothing } from '../clothing.state.svelte';

export function clothingHandler(): void {
    listen(FigureSetIdsEventMessage, data =>
        clothing.setOwnership(data.figureSetIds, data.boundFurnitureNames),
    );
}
