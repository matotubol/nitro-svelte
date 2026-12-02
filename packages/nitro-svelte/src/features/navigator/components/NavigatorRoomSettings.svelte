<script lang="ts">
    import { RoomDoorModeEnum, RoomTradeModeEnum } from '@nitrodevco/nitro-api';

    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import RadioButton from '#base/ui/controls/RadioButton.svelte';
    import Checkbox from '#base/ui/controls/Checkbox.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Select from '#base/ui/controls/Select.svelte';
    import TabStrip from '#base/ui/controls/TabStrip.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { roomModeration } from '#base/features/room/api';
    import { roomSettings } from '../settings/roomSettings.state.svelte';

    import { navigator } from '../navigator.state.svelte';
    import { navigatorCategoryLabel } from '../navigatorCategory';
    import type { RoomSettings } from '../settings/roomSettings';
    import { roomSettingsErrorText } from '../settings/roomSettings';

    /** `RoomSettings` — the owner's door, category, tags and behaviour in one form. */
    type Props = {
        settings: RoomSettings;
    };

    const { settings }: Props = $props();

    const MAX_USER_OPTIONS = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100];
    /** the room settings packet carries exactly two tag slots */
    const TAG_SLOTS = [0, 1];

    const DOOR_OPTIONS: [RoomDoorModeEnum, string, string][] = [
        [RoomDoorModeEnum.Open, 'navigator.roomsettings.doormode.open', 'Open'],
        [
            RoomDoorModeEnum.Locked,
            'navigator.roomsettings.doormode.doorbell',
            'Doorbell',
        ],
        [
            RoomDoorModeEnum.Password,
            'navigator.roomsettings.doormode.password',
            'Password',
        ],
        [
            RoomDoorModeEnum.Invisible,
            'navigator.roomsettings.doormode.invisible',
            'Invisible',
        ],
    ];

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

    /*
     * Seeded from the loaded record. The owner re-keys this component per room (`{#key}`
     * in RoomSettingsView), so a form for another room never inherits half-edited state.
     */
    // svelte-ignore state_referenced_locally
    let name = $state(settings.name);
    // svelte-ignore state_referenced_locally
    let description = $state(settings.description);
    // svelte-ignore state_referenced_locally
    let doorMode: RoomDoorModeEnum = $state(settings.doorMode);
    let passwordConfirm = $state('');
    let tab = $state(1);
    // svelte-ignore state_referenced_locally
    const advanced = $state({ ...settings.advanced });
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

    const groupRoom = $derived(roomModeration.isGroupRoom(settings.roomId));
    const needsPassword = $derived(doorMode === RoomDoorModeEnum.Password);
    const canSubmit = $derived(
        name.trim().length > 0 &&
            Number.isInteger(advanced.chatFullHearRange) &&
            advanced.chatFullHearRange >= 0 &&
            advanced.chatFullHearRange <= 100 &&
            (!needsPassword || (password.length > 0 && password === passwordConfirm)),
    );

    const visitorOptions = $derived(
        [...new Set([...MAX_USER_OPTIONS, settings.maxVisitors])]
            .filter(option => option <= (settings.maxVisitorsLimit || 100))
            .sort((a, b) => a - b),
    );

    const errorText = $derived(
        roomSettings.roomSettingsErrorCode === undefined
            ? undefined
            : roomSettingsErrorText(roomSettings.roomSettingsErrorCode),
    );

    const submit = () => {
        if (!canSubmit) return;

        roomSettings.saveRoomSettings({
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
            advanced: { ...advanced },
        });
    };

    /** Deleting a room is not undoable, so the button asks once before it means it. */
    const deleteRoom = () => {
        if (!confirmingDelete) {
            confirmingDelete = true;

            return;
        }

        roomSettings.deleteRoom();
    };

    let bannedUserId = $state<number>();
    type ModerationField = 'whoCanMute' | 'whoCanKick' | 'whoCanBan';
    const tabs = $derived([
        { id: 1, label: i18n.t('navigator.roomsettings.tab.1', 'Basic') },
        { id: 2, label: i18n.t('navigator.roomsettings.tab.2', 'Access') },
        { id: 4, label: i18n.t('navigator.roomsettings.tab.4', 'Advanced') },
        { id: 5, label: i18n.t('navigator.roomsettings.tab.5', 'Moderation') },
    ]);
    const thicknessOptions = $derived(
        [-2, -1, 0, 1].map((value, index) => ({
            value,
            label: i18n.t(
                `navigator.roomsettings.thickness.${value}`,
                ['Thinnest', 'Thin', 'Normal', 'Thick'][index],
            ),
        })),
    );
    const moderationOptions = $derived(
        [0, 1, 2, 4, 5].map((value, index) => ({
            value,
            label: i18n.t(
                `navigator.roomsettings.moderation.${['none', 'rights', 'all', 'group', 'rights_or_group'][index]}`,
                [
                    'Owner only',
                    'Users with rights',
                    'Everyone',
                    'Group administrators',
                    'Rights or group administrators',
                ][index],
            ),
        })),
    );
</script>

<div class="flex h-full min-h-0 flex-col text-[12px] leading-[15px] text-[#000]">
    <div class="shrink-0">
        <TabStrip
            {tabs}
            selected={tab}
            onselect={id => {
                tab = id;
                if (id === 5) roomSettings.loadBannedUsers();
            }}
            label={i18n.t('navigator.roomsettings', 'Room settings')}
            onloadfont={loadFlashFont}
            gap={0}
            inset={5}
            variant={3}
        />
    </div>
    <ScrollArea class="min-h-0 flex-1" variant={3}>
        <div class="flex flex-col gap-2 px-[16px] pt-2 pb-3">
            {#if tab === 1}
                <label class="flex flex-col gap-0.5 font-bold"
                    >{i18n.t('navigator.roomname', 'Room name')}
                    <input
                        class="settings-input"
                        maxlength="60"
                        onblur={submit}
                        bind:value={name}
                    />
                </label>
                <label class="flex flex-col gap-0.5 font-bold"
                    >{i18n.t('navigator.roomsettings.desc', 'Description')}
                    <textarea
                        class="settings-input h-[52px] resize-none"
                        maxlength="255"
                        onblur={submit}
                        bind:value={description}
                    ></textarea>
                </label>
                <div class="flex flex-col gap-0.5">
                    <span class="font-bold"
                        >{i18n.t('navigator.category', 'Category')}</span
                    >
                    <div class="h-[22px] shrink-0">
                        <Select
                            value={categoryId}
                            label={i18n.t('navigator.category', 'Category')}
                            options={[
                                {
                                    value: -1,
                                    label: i18n.t(
                                        'navigator.category.none',
                                        'No category',
                                    ),
                                },
                                ...navigator.flatCategories.map(category => ({
                                    value: category.id,
                                    label: navigatorCategoryLabel(category),
                                })),
                            ]}
                            onchange={value => {
                                categoryId = value;
                                submit();
                            }}
                        />
                    </div>
                </div>
                <div class="flex flex-col gap-0.5">
                    <span class="font-bold"
                        >{i18n.t('navigator.maxvisitors', 'Maximum visitors')}</span
                    >
                    <div class="h-[22px] shrink-0">
                        <Select
                            value={maxVisitors}
                            label={i18n.t('navigator.maxvisitors', 'Maximum visitors')}
                            options={visitorOptions.map(value => ({
                                value,
                                label: String(value),
                            }))}
                            onchange={value => {
                                maxVisitors = value;
                                submit();
                            }}
                        />
                    </div>
                </div>
                <div class="flex flex-col gap-0.5">
                    <span class="font-bold"
                        >{i18n.t('navigator.tradesettings', 'Trading')}</span
                    >
                    <div class="h-[22px] shrink-0">
                        <Select
                            value={tradeMode}
                            label={i18n.t('navigator.tradesettings', 'Trading')}
                            options={TRADE_OPTIONS.map(([value, key, fallback]) => ({
                                value,
                                label: i18n.t(key, fallback),
                            }))}
                            onchange={value => {
                                tradeMode = value;
                                submit();
                            }}
                        />
                    </div>
                </div>
                <div>
                    <span class="font-bold">{i18n.t('navigator.tags', 'Tags')}</span>
                    <div class="flex gap-2">
                        {#each TAG_SLOTS as index (index)}<input
                                class="settings-input min-w-0 flex-1"
                                maxlength="24"
                                aria-label="{i18n.t('navigator.tags', 'Tags')} {index +
                                    1}"
                                onblur={submit}
                                bind:value={tags[index]}
                            />{/each}
                    </div>
                </div>
                <Checkbox
                    bind:checked={allowWalkThrough}
                    onchange={value => {
                        allowWalkThrough = value;
                        submit();
                    }}
                    label={i18n.t(
                        'navigator.roomsettings.allow_walk_through',
                        'Walk through other users',
                    )}
                />
                <button
                    type="button"
                    class="cursor-pointer self-start underline"
                    disabled={groupRoom}
                    title={groupRoom
                        ? i18n.t(
                              'group.deletebase.body',
                              'A group homeroom cannot be deleted.',
                          )
                        : undefined}
                    onclick={deleteRoom}
                    >{confirmingDelete
                        ? i18n.t(
                              'navigator.roomsettings.deleteroom.confirm',
                              'Really delete this room?',
                          )
                        : i18n.t(
                              'navigator.roomsettings.delete',
                              'Delete this room',
                          )}</button
                >
                {#if confirmingDelete}<button
                        type="button"
                        class="cursor-pointer self-start underline"
                        onclick={() => (confirmingDelete = false)}
                        >{i18n.t('generic.cancel', 'Cancel')}</button
                    >{/if}
            {:else if tab === 2}
                <p class="font-bold">
                    {i18n.t(
                        'navigator.roomsettings.roomaccess.caption',
                        'Who can enter this room?',
                    )}
                </p>
                <fieldset class="flex flex-col gap-2">
                    <legend class="mb-2 font-bold"
                        >{i18n.t(
                            'navigator.roomsettings.doormode',
                            'Room access',
                        )}</legend
                    >
                    {#each DOOR_OPTIONS as [value, key, fallback] (value)}<RadioButton
                            name="room-door-mode"
                            {value}
                            selected={doorMode}
                            onchange={value => {
                                doorMode = value;
                                submit();
                            }}
                            label={i18n.t(key, fallback)}
                        />{/each}
                </fieldset>
                {#if groupRoom}
                    <p>
                        {i18n.t(
                            'navigator.roomsettings.roomaccess.guild.disclaimer',
                            'Group members can enter their homeroom even with a password or doorbell.',
                        )}
                    </p>
                {/if}
                {#if needsPassword}
                    <label class="flex flex-col gap-0.5"
                        >{i18n.t('navigator.roomsettings.password', 'Password')}<input
                            class="settings-input"
                            type="password"
                            maxlength="64"
                            autocomplete="new-password"
                            onblur={submit}
                            bind:value={password}
                        /></label
                    >
                    <label class="flex flex-col gap-0.5"
                        >{i18n.t(
                            'navigator.roomsettings.passwordconfirm',
                            'Confirm password',
                        )}<input
                            class="settings-input"
                            type="password"
                            maxlength="64"
                            autocomplete="new-password"
                            onblur={submit}
                            bind:value={passwordConfirm}
                        /></label
                    >
                {/if}
                <p class="mt-4 font-bold">
                    {i18n.t('navigator.roomsettings.pets', 'Pets')}
                </p>
                <Checkbox
                    bind:checked={allowPets}
                    onchange={value => {
                        allowPets = value;
                        submit();
                    }}
                    label={i18n.t('navigator.roomsettings.allowpets', 'Allow pets')}
                />
                <Checkbox
                    bind:checked={allowFoodConsume}
                    onchange={value => {
                        allowFoodConsume = value;
                        submit();
                    }}
                    label={i18n.t(
                        'navigator.roomsettings.allowfoodconsume',
                        'Pets can eat your food',
                    )}
                />
            {:else if tab === 4}
                <p class="font-bold">
                    {i18n.t('navigator.roomsettings.vip_settings', 'Room appearance')}
                </p>
                <Checkbox
                    bind:checked={hideWalls}
                    onchange={value => {
                        hideWalls = value;
                        submit();
                    }}
                    label={i18n.t(
                        'navigator.roomsettings.hide_walls',
                        'Hide the walls',
                    )}
                />
                <span
                    >{i18n.t(
                        'navigator.roomsettings.wall_thickness',
                        'Wall thickness',
                    )}</span
                >
                <div class="h-[22px] shrink-0">
                    <Select
                        value={advanced.wallThickness}
                        label={i18n.t(
                            'navigator.roomsettings.wall_thickness',
                            'Wall thickness',
                        )}
                        options={thicknessOptions}
                        onchange={value => {
                            advanced.wallThickness = value;
                            submit();
                        }}
                    />
                </div>
                <span
                    >{i18n.t(
                        'navigator.roomsettings.floor_thickness',
                        'Floor thickness',
                    )}</span
                >
                <div class="h-[22px] shrink-0">
                    <Select
                        value={advanced.floorThickness}
                        label={i18n.t(
                            'navigator.roomsettings.floor_thickness',
                            'Floor thickness',
                        )}
                        options={thicknessOptions}
                        onchange={value => {
                            advanced.floorThickness = value;
                            submit();
                        }}
                    />
                </div>
                <p class="mt-2 font-bold">
                    {i18n.t('navigator.roomsettings.chat_settings', 'Chat settings')}
                </p>
                <div class="h-[22px] shrink-0">
                    <Select
                        value={advanced.chatMode}
                        label={i18n.t('navigator.roomsettings.chat.mode', 'Chat mode')}
                        options={[
                            {
                                value: 0,
                                label: i18n.t(
                                    'navigator.roomsettings.chat.mode.freeflow',
                                    'Free flow',
                                ),
                            },
                            {
                                value: 1,
                                label: i18n.t(
                                    'navigator.roomsettings.chat.mode.old',
                                    'Line by line',
                                ),
                            },
                        ]}
                        onchange={value => {
                            advanced.chatMode = value;
                            submit();
                        }}
                    />
                </div>
                <div class="h-[22px] shrink-0">
                    <Select
                        value={advanced.chatBubbleSize}
                        label={i18n.t(
                            'navigator.roomsettings.chat.bubble',
                            'Bubble width',
                        )}
                        options={['Wide', 'Normal', 'Thin'].map((label, value) => ({
                            value,
                            label: i18n.t(
                                `navigator.roomsettings.chat.bubble.${value}`,
                                label,
                            ),
                        }))}
                        onchange={value => {
                            advanced.chatBubbleSize = value;
                            submit();
                        }}
                    />
                </div>
                <div class="h-[22px] shrink-0">
                    <Select
                        value={advanced.chatScrollUpFrequency}
                        label={i18n.t(
                            'navigator.roomsettings.chat.speed',
                            'Chat speed',
                        )}
                        options={['Fast', 'Normal', 'Slow'].map((label, value) => ({
                            value,
                            label: i18n.t(
                                `navigator.roomsettings.chat.speed.${value}`,
                                label,
                            ),
                        }))}
                        onchange={value => {
                            advanced.chatScrollUpFrequency = value;
                            submit();
                        }}
                    />
                </div>
                <div class="h-[22px] shrink-0">
                    <Select
                        value={advanced.chatFloodSensitivity}
                        label={i18n.t(
                            'navigator.roomsettings.chat.flood_sensitivity',
                            'Flood protection',
                        )}
                        options={[
                            'Strict flood protection',
                            'Normal flood protection',
                            'Minimal flood protection',
                        ].map((label, value) => ({
                            value,
                            label: i18n.t(
                                `navigator.roomsettings.chat.flood.${value}`,
                                label,
                            ),
                        }))}
                        onchange={value => {
                            advanced.chatFloodSensitivity = value;
                            submit();
                        }}
                    />
                </div>
                <label class="flex items-center justify-between gap-2"
                    >{i18n.t(
                        'navigator.roomsettings.chat.hear_range',
                        'Hearing range',
                    )}<input
                        class="settings-input w-16"
                        type="number"
                        min="0"
                        max="100"
                        onblur={submit}
                        bind:value={advanced.chatFullHearRange}
                    /></label
                >
            {:else}
                <p>
                    {i18n.t(
                        'navigator.roomsettings.moderation.header',
                        'Choose who can moderate visitors in your room.',
                    )}
                </p>
                {#each ['whoCanMute', 'whoCanKick', 'whoCanBan'] as field, index (field)}
                    <div class="mt-1">
                        <p class="mb-0.5 font-bold">
                            {i18n.t(
                                `navigator.roomsettings.moderation.${['mute', 'kick', 'ban'][index]}.header`,
                                ['Who can mute?', 'Who can kick?', 'Who can ban?'][
                                    index
                                ],
                            )}
                        </p>
                        <div class="h-[24px] w-[276px] max-w-full">
                            <Select
                                value={advanced[field as ModerationField]}
                                label={i18n.t(
                                    `navigator.roomsettings.moderation.${['mute', 'kick', 'ban'][index]}.header`,
                                    ['Who can mute?', 'Who can kick?', 'Who can ban?'][
                                        index
                                    ],
                                )}
                                options={moderationOptions.filter(
                                    option =>
                                        option.value === 0 ||
                                        option.value === 1 ||
                                        (field === 'whoCanKick' &&
                                            option.value === 2) ||
                                        option.value ===
                                            advanced[field as ModerationField],
                                )}
                                onchange={value => {
                                    advanced[field as ModerationField] = value;
                                    submit();
                                }}
                            />
                        </div>
                    </div>
                {/each}
                <div class="mt-2 flex gap-[14px]">
                    <div
                        class="h-[156px] w-[171px] shrink-0 rounded-[7px] border border-[#777] bg-white p-[3px]"
                    >
                        <ScrollArea
                            variant={3}
                            class="h-full"
                            style="overflow-y: scroll;"
                        >
                            <div
                                role="listbox"
                                aria-label={i18n.t(
                                    'navigator.roomsettings.moderation.banned.users',
                                    'Banned users',
                                )}
                            >
                                {#each roomSettings.bannedUsers as banned (banned.userId)}
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={bannedUserId === banned.userId}
                                        class="block w-full cursor-pointer px-1 py-0.5 text-left"
                                        class:bg-[#d6eeff]={bannedUserId ===
                                            banned.userId}
                                        onclick={() => (bannedUserId = banned.userId)}
                                        >{banned.userName}</button
                                    >
                                {/each}
                            </div>
                        </ScrollArea>
                    </div>
                    <div
                        class="flex min-w-0 flex-1 flex-col items-start gap-2 pt-[36px]"
                    >
                        <span
                            >{i18n.t(
                                'navigator.roomsettings.moderation.banned.users',
                                'Banned users',
                            )}</span
                        >
                        <Button
                            variant={0}
                            class="h-[32px]"
                            disabled={!roomSettings.bannedUsers.some(
                                banned => banned.userId === bannedUserId,
                            )}
                            onclick={() => {
                                if (bannedUserId !== undefined)
                                    roomSettings.unban(bannedUserId);
                            }}
                            >{i18n.t(
                                'navigator.roomsettings.moderation.unban',
                                'Unban',
                            )}</Button
                        >
                    </div>
                </div>
            {/if}
        </div>
    </ScrollArea>
    {#if errorText}<p role="alert" class="px-4 py-1 text-[#b00000]">
            {i18n.t(errorText[0], errorText[1])}
        </p>{/if}
</div>

<style>
    .settings-input {
        border: 1px solid #959595;
        border-radius: 3px;
        background: #fbfbf9;
        color: #000;
        padding: 2px 4px;
        font: inherit;
        font-weight: normal;
        min-height: 20px;
    }
    .settings-input:focus-visible {
        outline: 2px solid #418db0;
        outline-offset: 1px;
    }
</style>
