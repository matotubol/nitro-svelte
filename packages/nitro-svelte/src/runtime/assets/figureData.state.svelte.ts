import type { IFigureData } from '@nitrodevco/nitro-api';
import { appScope } from '#base/runtime/session/scopes';

/** Boot-owned, deploy-scoped figure catalogue shared with the editor. No renderer handles. */
export class FigureDataState {
    data: IFigureData = $state.raw({});
    constructor() {
        appScope.onReset(() => {
            this.data = {};
        });
    }
    setData(data: IFigureData): void {
        this.data = data;
    }
}
export const figureData = new FigureDataState();
