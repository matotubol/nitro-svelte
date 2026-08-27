import type { AvatarScaleType, IActiveActionData, IAssetAvatarActionData, IAssetAvatarActionOffset } from '@nitrodevco/nitro-api';

import { ActionDefinition } from './ActionDefinition';

export class AvatarActionManager {
    private _actions: Map<string, ActionDefinition> = new Map();
    // id lookup mirroring "first state-map entry with this id wins"; rebuilt per update
    private _actionsById: Map<string, ActionDefinition> = new Map();
    private _actionOffsets: Map<string, IAssetAvatarActionOffset> = new Map();
    private _defaultAction: ActionDefinition | undefined = undefined;

    public updateActions(data: IAssetAvatarActionData): void {
        if (data.actions) {
            for (const action of data.actions) {
                if (!action || !action.state) continue;

                const definition = new ActionDefinition(action);

                this._actions.set(definition.state, definition);
            }
        }

        if (data.actionOffsets) for (const offset of data.actionOffsets) this._actionOffsets.set(offset.action, offset);

        // re-apply every known offset: updates may have replaced the definition objects
        for (const offset of this._actionOffsets.values()) {
            const action = this._actions.get(offset.action);

            if (!action) continue;

            for (const canvasOffset of offset.offsets) {
                action.setOffsets(canvasOffset.size, canvasOffset.direction, [canvasOffset.x ?? 0, canvasOffset.y ?? 0, canvasOffset.z ?? 0]);
            }
        }

        this._actionsById.clear();

        for (const action of this._actions.values()) {
            if (!this._actionsById.has(action.id)) this._actionsById.set(action.id, action);
        }
    }

    public getActionDefinition(id: string): ActionDefinition | undefined {
        return this._actionsById.get(id);
    }

    public getActionDefinitionWithState(state: string): ActionDefinition | undefined {
        return this._actions.get(state);
    }

    public getDefaultAction(): ActionDefinition | undefined {
        // legacy quirk: memoized forever — a later updateActions never refreshes it
        if (this._defaultAction) return this._defaultAction;

        for (const action of this._actions.values()) {
            if (!action.isDefault) continue;

            this._defaultAction = action;

            return action;
        }

        return undefined;
    }

    public getCanvasOffsets(actions: IActiveActionData[], size: AvatarScaleType, direction: number): number[] {
        // last action with offsets for this size/direction wins
        let canvasOffsets: number[] = [];

        for (const activeAction of actions) {
            if (!activeAction || !activeAction.type) continue;

            const offsets = this._actions.get(activeAction.type)?.getOffsets(size, direction);

            if (offsets) canvasOffsets = offsets;
        }

        return canvasOffsets;
    }

    public sortActions(actions: IActiveActionData[]): IActiveActionData[] {
        const validatedActions: IActiveActionData[] = [];

        for (const action of this.filterActions(actions)) {
            const definition = this._actions.get(action.type);

            if (!definition) continue;

            action.definition = definition;

            validatedActions.push(action);
        }

        // stable: equal precedence keeps append order
        validatedActions.sort((a, b) => b.definition!.precedence - a.definition!.precedence);

        return validatedActions;
    }

    private filterActions(actions: IActiveActionData[]): IActiveActionData[] {
        const preventions = new Set<string>();

        for (const action of actions) {
            if (!action) continue;

            const definition = this._actions.get(action.type);

            if (definition) for (const prevented of definition.getPrevents(action.actionParameter)) preventions.add(prevented);
        }

        const activeActions: IActiveActionData[] = [];

        for (const action of actions) {
            if (!action) continue;

            // effects are prevented per parameter ("fx.101"), everything else by state
            const actionType = (action.type as string === 'fx') ? `${action.type}.${action.actionParameter}` : action.type as string;

            if (preventions.has(actionType)) continue;

            activeActions.push(action);
        }

        return activeActions;
    }
}
