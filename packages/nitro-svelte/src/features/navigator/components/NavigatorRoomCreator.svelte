<script lang="ts">
    import { RoomTradeModeEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import { user } from '#base/core/user/user.state.svelte';
    import ModalDialog from '#base/ui/ModalDialog.svelte';

    import { navigator } from '../navigator.state.svelte';
    import { navigatorCategoryLabel } from '../navigatorCategory';
    import { navigatorRoomModelImageUrl } from '../navigatorRoom';
    import { navigatorRoomModels } from '../navigatorRoomModel';

    /** `RoomCreator` — name, blurb, floor plan, category and trade rules in one pass. */

    const MAX_USER_OPTIONS = [10, 15, 20, 25, 30, 35, 40, 45, 50];

    const TRADE_OPTIONS: [RoomTradeModeEnum, string, string][] = [
        [RoomTradeModeEnum.Disabled, 'navigator.roomsettings.trade_not_allowed', 'Not allowed'],
        [
            RoomTradeModeEnum.RoomOwnerAndRights,
            'navigator.roomsettings.trade_not_with_Controller',
            'Owner and rights',
        ],
        [RoomTradeModeEnum.Everyone, 'navigator.roomsettings.trade_allowed', 'Everyone'],
    ];

    const models = navigatorRoomModels();

    let name = $state('');
    let description = $state('');
    let modelName = $state(models[0]?.name ?? '');
    let categoryId = $state(0);
    let maxPlayers = $state(MAX_USER_OPTIONS[0]);
    let tradeMode: RoomTradeModeEnum = $state(RoomTradeModeEnum.RoomOwnerAndRights);

    const canSubmit = $derived(
        navigator.canCreateRoom && name.trim().length > 0 && modelName.length > 0,
    );

    const submit = () => {
        if (!canSubmit) return;

        navigator.createRoom({
            name: name.trim(),
            description: description.trim(),
            modelName,
            categoryId,
            maxPlayers,
            tradeMode,
        });
    };
</script>

<ModalDialog
    title={i18n.t('navigator.createroom.title', 'Create a room')}
    width={420}
    onclose={() => navigator.closeCreator()}
>
    <div class="form">
        <label class="row">
            <span class="nitro-label">
                {i18n.t('navigator.createroom.roomnameinfo', 'Room name')}
            </span>
            <input class="nitro-field" type="text" maxlength="60" bind:value={name} />
        </label>

        <label class="row">
            <span class="nitro-label">
                {i18n.t('navigator.createroom.roomdescinfo', 'Description')}
            </span>
            <textarea class="nitro-field" rows="2" maxlength="255" bind:value={description}></textarea>
        </label>

        <div class="columns">
            <label class="row grow">
                <span class="nitro-label">{i18n.t('navigator.category', 'Category')}</span>
                <select class="nitro-field" bind:value={categoryId}>
                    <option value={0}>{i18n.t('navigator.category.none', 'No category')}</option>
                    {#each navigator.flatCategories as category (category.id)}
                        <option value={category.id}>{navigatorCategoryLabel(category)}</option>
                    {/each}
                </select>
            </label>

            <label class="row narrow">
                <span class="nitro-label">{i18n.t('navigator.maxvisitors', 'Max users')}</span>
                <select class="nitro-field" bind:value={maxPlayers}>
                    {#each MAX_USER_OPTIONS as option (option)}
                        <option value={option}>{option}</option>
                    {/each}
                </select>
            </label>

            <label class="row narrow">
                <span class="nitro-label">{i18n.t('navigator.tradesettings', 'Trading')}</span>
                <select class="nitro-field" bind:value={tradeMode}>
                    {#each TRADE_OPTIONS as [value, key, fallback] (value)}
                        <option {value}>{i18n.t(key, fallback)}</option>
                    {/each}
                </select>
            </label>
        </div>

        <div class="models">
            {#each models as model (model.name)}
                {@const locked = model.clubLevel > user.clubLevel}
                <button
                    type="button"
                    class="model"
                    class:selected={modelName === model.name}
                    disabled={locked}
                    title="{model.tileSize} {i18n.t('navigator.createroom.tilesize', 'tiles')}"
                    onclick={() => (modelName = model.name)}
                >
                    <img src={navigatorRoomModelImageUrl(model.name)} alt={model.name} />
                    <span class="tiles">{model.tileSize}</span>
                </button>
            {/each}
        </div>

        {#if !navigator.canCreateRoom}
            <p class="limit">
                {i18n.t(
                    'navigator.createroom.maxroomsreached.info',
                    'You have reached your room limit',
                    { amount: String(navigator.createdRoomLimit) },
                )}
            </p>
        {/if}
    </div>

    {#snippet actions()}
        <button type="button" class="nitro-button" onclick={() => navigator.closeCreator()}>
            {i18n.t('generic.cancel', 'Cancel')}
        </button>
        <button
            type="button"
            class="nitro-button nitro-button-primary"
            disabled={!canSubmit}
            onclick={submit}
        >
            {i18n.t('navigator.createroom.create', 'Create')}
        </button>
    {/snippet}
</ModalDialog>

<style>
    .form {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .row {
        display: block;
    }

    .columns {
        display: flex;
        gap: 6px;
    }

    .grow {
        min-width: 0;
        flex: 1 1 auto;
    }

    .narrow {
        width: 96px;
        flex: 0 0 auto;
    }

    .models {
        display: grid;
        max-height: 190px;
        gap: 4px;
        grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
        overflow-y: auto;
        padding: 4px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.25);
    }

    .model {
        position: relative;
        display: flex;
        height: 60px;
        align-items: center;
        justify-content: center;
        padding: 2px;
        border: 1px solid transparent;
        border-radius: 3px;
        background: rgb(255 255 255 / 0.06);
        cursor: pointer;
    }

    .model:hover:not(:disabled) {
        background: rgb(255 255 255 / 0.16);
    }

    .model.selected {
        border-color: #63c5e9;
        background: rgb(99 197 233 / 0.25);
    }

    .model:disabled {
        cursor: default;
        opacity: 0.35;
    }

    .model img {
        max-width: 100%;
        max-height: 100%;
        image-rendering: pixelated;
    }

    .tiles {
        position: absolute;
        right: 2px;
        bottom: 1px;
        color: rgb(255 255 255 / 0.7);
        font-size: 9px;
    }

    .limit {
        margin: 0;
        color: #ffb11b;
        font-size: 11px;
    }
</style>
