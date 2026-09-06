<script lang="ts">
    import { RoomDoorModeEnum, RoomTradeModeEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';

    import { navigator } from '../navigator.state.svelte';
    import { navigatorCategoryLabel } from '../navigatorCategory';
    import type { NavigatorRoomSettings } from '../navigatorRoomSettings';
    import { navigatorRoomSettingsErrorText } from '../navigatorRoomSettings';

    /** `RoomSettings` — the owner's door, category, tags and behaviour in one form. */
    type Props = {
        settings: NavigatorRoomSettings;
    };

    const { settings }: Props = $props();

    const MAX_USER_OPTIONS = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100];
    /** the room settings packet carries exactly two tag slots */
    const TAG_SLOTS = [0, 1];

    const DOOR_OPTIONS: [RoomDoorModeEnum, string, string][] = [
        [RoomDoorModeEnum.Open, 'navigator.roomsettings.doormode.open', 'Open'],
        [RoomDoorModeEnum.Locked, 'navigator.roomsettings.doormode.doorbell', 'Doorbell'],
        [RoomDoorModeEnum.Password, 'navigator.roomsettings.doormode.password', 'Password'],
        [RoomDoorModeEnum.Invisible, 'navigator.roomsettings.doormode.invisible', 'Invisible'],
    ];

    const TRADE_OPTIONS: [RoomTradeModeEnum, string, string][] = [
        [RoomTradeModeEnum.Disabled, 'navigator.roomsettings.trade_not_allowed', 'Not allowed'],
        [
            RoomTradeModeEnum.RoomOwnerAndRights,
            'navigator.roomsettings.trade_not_with_Controller',
            'Owner and rights',
        ],
        [RoomTradeModeEnum.Everyone, 'navigator.roomsettings.trade_allowed', 'Everyone'],
    ];

    /*
     * Seeded from the loaded record. The owner re-keys this component per room (`{#key}`
     * in NavigatorView), so a form for another room never inherits half-edited state.
     */
    // svelte-ignore state_referenced_locally
    let name = $state(settings.name);
    // svelte-ignore state_referenced_locally
    let description = $state(settings.description);
    // svelte-ignore state_referenced_locally
    let doorMode: RoomDoorModeEnum = $state(settings.doorMode);
    let password = $state('');
    // svelte-ignore state_referenced_locally
    let maxVisitors = $state(settings.maxVisitors);
    // svelte-ignore state_referenced_locally
    let categoryId = $state(settings.categoryId);
    // bound per slot below, so the array is mutated in place rather than reassigned
    const tags = $state(TAG_SLOTS.map(index => settings.tags[index] ?? ''));
    // svelte-ignore state_referenced_locally
    let tradeMode: RoomTradeModeEnum = $state(settings.tradeMode);
    // svelte-ignore state_referenced_locally
    let allowPets = $state(settings.allowPets);
    // svelte-ignore state_referenced_locally
    let allowFoodConsume = $state(settings.allowFoodConsume);
    // svelte-ignore state_referenced_locally
    let allowWalkThrough = $state(settings.allowWalkThrough);
    // svelte-ignore state_referenced_locally
    let hideWalls = $state(settings.hideWalls);

    let confirmingDelete = $state(false);

    const needsPassword = $derived(doorMode === RoomDoorModeEnum.Password);
    const canSubmit = $derived(name.trim().length > 0 && (!needsPassword || password.length > 0));

    const visitorOptions = $derived(
        MAX_USER_OPTIONS.filter(option => option <= (settings.maxVisitorsLimit || 100)),
    );

    const errorText = $derived(
        navigator.roomSettingsErrorCode === undefined
            ? undefined
            : navigatorRoomSettingsErrorText(navigator.roomSettingsErrorCode),
    );

    const submit = () => {
        if (!canSubmit) return;

        navigator.saveRoomSettings({
            name: name.trim(),
            description: description.trim(),
            doorMode,
            password: needsPassword ? password : '',
            maxVisitors,
            categoryId,
            tags: tags.map(tag => tag.trim()).filter(tag => tag.length > 0),
            tradeMode,
            allowPets,
            allowFoodConsume,
            allowWalkThrough,
            hideWalls,
        });
    };

    /** Deleting a room is not undoable, so the button asks once before it means it. */
    const deleteRoom = () => {
        if (!confirmingDelete) {
            confirmingDelete = true;

            return;
        }

        navigator.deleteRoom();
    };
</script>

<ModalDialog
    title={i18n.t('navigator.roomsettings', 'Room settings')}
    width={420}
    onclose={() => navigator.closeRoomSettings()}
>
    <div class="form">
        <label class="row">
            <span class="nitro-label">{i18n.t('navigator.roomname', 'Room name')}</span>
            <input class="nitro-field" type="text" maxlength="60" bind:value={name} />
        </label>

        <label class="row">
            <span class="nitro-label">
                {i18n.t('navigator.roomsettings.desc', 'Description')}
            </span>
            <textarea class="nitro-field" rows="2" maxlength="255" bind:value={description}></textarea>
        </label>

        <div class="columns">
            <label class="row grow">
                <span class="nitro-label">
                    {i18n.t('navigator.roomsettings.doormode', 'Door mode')}
                </span>
                <select class="nitro-field" bind:value={doorMode}>
                    {#each DOOR_OPTIONS as [value, key, fallback] (value)}
                        <option {value}>{i18n.t(key, fallback)}</option>
                    {/each}
                </select>
            </label>

            <label class="row narrow">
                <span class="nitro-label">{i18n.t('navigator.maxvisitors', 'Max users')}</span>
                <select class="nitro-field" bind:value={maxVisitors}>
                    {#each visitorOptions as option (option)}
                        <option value={option}>{option}</option>
                    {/each}
                </select>
            </label>
        </div>

        {#if needsPassword}
            <label class="row">
                <span class="nitro-label">
                    {i18n.t('navigator.roomsettings.password', 'Password')}
                </span>
                <input
                    class="nitro-field"
                    type="password"
                    maxlength="64"
                    placeholder={i18n.t('navigator.roomsettings.password.new', 'Set a new password')}
                    bind:value={password}
                />
            </label>
        {/if}

        <div class="columns">
            <label class="row grow">
                <span class="nitro-label">{i18n.t('navigator.category', 'Category')}</span>
                <select class="nitro-field" bind:value={categoryId}>
                    <option value={-1}>{i18n.t('navigator.category.none', 'No category')}</option>
                    {#each navigator.flatCategories as category (category.id)}
                        <option value={category.id}>{navigatorCategoryLabel(category)}</option>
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

        <div class="row">
            <span class="nitro-label">{i18n.t('navigator.roomsettings.tags', 'Tags')}</span>
            <div class="columns">
                {#each TAG_SLOTS as index (index)}
                    <input
                        class="nitro-field"
                        type="text"
                        maxlength="24"
                        aria-label="{i18n.t('navigator.roomsettings.tags', 'Tags')} {index + 1}"
                        bind:value={tags[index]}
                    />
                {/each}
            </div>
        </div>

        <div class="checks">
            <label class="check">
                <input type="checkbox" bind:checked={allowPets} />
                {i18n.t('navigator.roomsettings.allowpets', 'Allow pets')}
            </label>
            <label class="check">
                <input type="checkbox" bind:checked={allowFoodConsume} />
                {i18n.t('navigator.roomsettings.allowfoodconsume', 'Pets can eat your food')}
            </label>
            <label class="check">
                <input type="checkbox" bind:checked={allowWalkThrough} />
                {i18n.t('navigator.roomsettings.allow_walk_through', 'Walk through other users')}
            </label>
            <label class="check">
                <input type="checkbox" bind:checked={hideWalls} />
                {i18n.t('navigator.roomsettings.hide_walls', 'Hide the walls')}
            </label>
        </div>

        {#if errorText}
            <p class="error">{i18n.t(errorText[0], errorText[1])}</p>
        {/if}
    </div>

    {#snippet actions()}
        <button type="button" class="nitro-button danger" onclick={deleteRoom}>
            {confirmingDelete
                ? i18n.t('navigator.roomsettings.deleteroom.confirm', 'Really delete?')
                : i18n.t('navigator.roomsettings.deleteroom', 'Delete room')}
        </button>
        <button
            type="button"
            class="nitro-button nitro-button-primary"
            disabled={!canSubmit}
            onclick={submit}
        >
            {i18n.t('navigator.roomsettings.save', 'Save')}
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

    .columns > :global(.nitro-field) {
        min-width: 0;
        flex: 1 1 0;
    }

    .grow {
        min-width: 0;
        flex: 1 1 auto;
    }

    .narrow {
        width: 110px;
        flex: 0 0 auto;
    }

    .checks {
        display: grid;
        gap: 3px;
        grid-template-columns: 1fr 1fr;
    }

    .check {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
    }

    .error {
        margin: 0;
        color: #ff8a80;
        font-size: 11px;
    }

    .danger:hover {
        background: rgb(194 51 44 / 0.65);
    }
</style>
