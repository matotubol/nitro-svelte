<script lang="ts">
    import { RoomTradeModeEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { user } from '#base/features/user/api';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Select from '#base/ui/controls/Select.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { roomCreatorLayout } from '../layouts/roomCreatorLayout';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';

    import { navigator } from '../navigator.state.svelte';
    import { navigatorCategoryLabel } from '../navigatorCategory';
    import { navigatorRoomModelImageUrl } from '../navigatorRoom';
    import { navigatorRoomModels } from '../navigatorRoomModel';

    /** `RoomCreator` — name, blurb, floor plan, category and trade rules in one pass. */

    const MAX_USER_OPTIONS = [10, 15, 20, 25, 30, 35, 40, 45, 50];

    const TRADE_OPTIONS: [RoomTradeModeEnum, string, string][] = [
        [
            RoomTradeModeEnum.Disabled,
            'navigator.roomsettings.trade_not_allowed',
            'Not allowed',
        ],
        [
            RoomTradeModeEnum.RoomOwnerAndRights,
            'navigator.roomsettings.trade_not_with_Controller',
            'Owner and rights',
        ],
        [
            RoomTradeModeEnum.Everyone,
            'navigator.roomsettings.trade_allowed',
            'Everyone',
        ],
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
    const rects = roomCreatorLayout.regions;
    const position = (key: keyof typeof rects) =>
        regionStyle(roomCreatorLayout, rects[key]);
</script>

<ModalDialog
    variant={3}
    draggable
    title={i18n.t('navigator.createroom.title', 'Create a room')}
    width={roomCreatorLayout.width}
    height={roomCreatorLayout.height}
    onclose={() => navigator.closeCreator()}
>
    <div class="text-[11px] text-black" style={position('room_settings_container')}>
        <label
            for="creator-name"
            class="font-bold"
            style={position('create_room_caption')}
            >{i18n.t('navigator.roomname', 'Room name')}</label
        >
        <input
            id="creator-name"
            class="border border-[#777] bg-white px-1 text-[11px] outline-offset-1"
            style={position('room_name_input')}
            type="text"
            maxlength="60"
            bind:value={name}
        />
        <label
            for="creator-description"
            class="font-bold"
            style={position('create_desc_caption')}
            >{i18n.t('navigator.roomdesc', 'Description')}</label
        >
        <textarea
            id="creator-description"
            class="resize-none border border-[#777] bg-white px-1 text-[11px]"
            style={position('room_desc_input')}
            maxlength="255"
            bind:value={description}
        ></textarea>
        <label
            for="creator-category"
            class="font-bold"
            style={position('create_category_caption')}
            >{i18n.t('navigator.category', 'Category')}</label
        >
        <div style={position('categories_list')}>
            <Select
                id="creator-category"
                label={i18n.t('navigator.category', 'Category')}
                value={categoryId}
                options={[
                    {
                        value: 0,
                        label: i18n.t('navigator.category.none', 'No category'),
                    },
                    ...navigator.flatCategories
                        .filter(category => category.id !== 0)
                        .map(category => ({
                            value: category.id,
                            label: navigatorCategoryLabel(category),
                        })),
                ]}
                onchange={(value: number) => (categoryId = value)}
            />
        </div>
        <label
            for="creator-visitors"
            class="font-bold"
            style={position('create_visitors_caption')}
            >{i18n.t('navigator.maxvisitors', 'Max users')}</label
        >
        <div style={position('visitors_list')}>
            <Select
                id="creator-visitors"
                label={i18n.t('navigator.maxvisitors', 'Max users')}
                value={maxPlayers}
                options={MAX_USER_OPTIONS.map(value => ({
                    value,
                    label: String(value),
                }))}
                onchange={(value: number) => (maxPlayers = value)}
            />
        </div>
        <label
            for="creator-trading"
            class="font-bold"
            style={position('create_trade_caption')}
            >{i18n.t('navigator.tradesettings', 'Trading')}</label
        >
        <div style={position('trade_settings_list')}>
            <Select
                id="creator-trading"
                label={i18n.t('navigator.tradesettings', 'Trading')}
                value={tradeMode}
                options={TRADE_OPTIONS.map(([value, key, fallback]) => ({
                    value,
                    label: i18n.t(key, fallback),
                }))}
                onchange={(value: RoomTradeModeEnum) => (tradeMode = value)}
            />
        </div>
        <Button
            family="buttonThick"
            variant={0}
            style={position('create_button')}
            disabled={!canSubmit}
            onclick={submit}
        >
            {i18n.t('navigator.createroom.create', 'Create')}
        </Button>
        <Button
            variant={0}
            style={position('back_button')}
            onclick={() => navigator.closeCreator()}
        >
            {i18n.t('generic.cancel', 'Cancel')}
        </Button>
    </div>
    <div style={position('room_layout_container')}>
        <span class="text-[11px] font-bold" style={position('choose_layout_caption')}
            >{i18n.t(
                'navigator.createroom.chooselayoutcaption',
                'Choose a room layout',
            )}</span
        >
        <ScrollArea variant={0} class="absolute top-5 left-0 h-[295px] w-[295px]">
            <div class="grid grid-cols-[137px_137px]">
                {#each models as model (model.name)}
                    {@const locked = model.clubLevel > user.clubLevel}
                    {@const selected = modelName === model.name}
                    <button
                        type="button"
                        class="relative h-[99px] w-[137px] cursor-pointer border-0 bg-transparent p-0 disabled:cursor-default disabled:opacity-40"
                        aria-label={model.name}
                        aria-pressed={selected}
                        disabled={locked}
                        onclick={() => (modelName = model.name)}
                    >
                        <Border
                            variant={0}
                            tint={selected ? '#6f8285' : '#cccccc'}
                            class="absolute top-0 left-0 h-[96px] w-[135px]"
                        >
                            <span
                                class="absolute inset-0 grid place-items-center overflow-hidden"
                            >
                                <img
                                    class="pixel-art max-w-none"
                                    src={navigatorRoomModelImageUrl(model.name)}
                                    alt=""
                                />
                            </span>
                            <span
                                class={[
                                    'absolute top-[78px] left-[25px] text-[10px] leading-[13px]',
                                    selected ? 'text-white' : 'text-black',
                                ]}
                            >
                                {model.tileSize}
                                {i18n.t('navigator.createroom.tilesize', 'tiles')}
                            </span>
                            <img
                                class="pixel-art absolute top-20 left-[5px]"
                                src={selected
                                    ? '/assets/images/layouts/room_tile_white.png'
                                    : '/assets/images/layouts/room_tile_black.png'}
                                alt=""
                            />
                            {#if selected}<img
                                    class="pixel-art absolute top-0 left-[60px]"
                                    src="/assets/images/layouts/room_select_arrow.png"
                                    alt=""
                                />{/if}
                            {#if locked}<span
                                    class="absolute top-[5px] right-[6px] text-[10px] font-bold"
                                    >HC</span
                                >{/if}
                        </Border>
                    </button>
                {/each}
            </div>
        </ScrollArea>
    </div>
    {#if !navigator.canCreateRoom}
        <div
            role="status"
            class="absolute inset-0 flex items-center justify-center bg-[#eceae0]/95 p-6 text-center text-xs"
        >
            {i18n.t(
                'navigator.createroom.maxroomsreached.info',
                'You have reached your room limit',
                { amount: String(navigator.createdRoomLimit) },
            )}
        </div>
    {/if}
</ModalDialog>
