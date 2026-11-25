<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ObjectMenu from '#base/ui/overlays/ObjectMenu.svelte';
    import AvatarSignals from './AvatarSignals.svelte';
    import AvatarRelationships from './AvatarRelationships.svelte';

    import type {
        AvatarMenuAction,
        avatarMenuPermissions,
    } from '../avatarMenuPermissions';
    import { avatarMenuLayout } from '../layouts/avatarMenuLayout';
    import type {
        AvatarModerationAction,
        avatarModerationPermissions,
    } from '../avatarModerationPermissions';

    type Page = 'main' | 'expressions' | 'dance' | 'signs';
    type MenuAction =
        | AvatarMenuAction
        | AvatarModerationAction
        | 'expressions'
        | 'dance_menu'
        | 'signs'
        | 'back'
        | 'moderate'
        | 'relationship'
        | 'ban_with_duration'
        | 'mute'
        | 'actions';
    const {
        name,
        own,
        permissions,
        page,
        expressionsEnabled,
        onaction,
        onpage,
        moderation,
        onmoderation,
        friendship = 'loading',
        respectLeft = 0,
        respectUnlimited = false,
        relationshipType = 0,
    }: {
        name: string;
        own: boolean;
        permissions: ReturnType<typeof avatarMenuPermissions>;
        page: Page;
        expressionsEnabled: boolean;
        onaction: (action: AvatarMenuAction) => void;
        onpage: (page: Page) => void;
        moderation?: ReturnType<typeof avatarModerationPermissions>;
        onmoderation?: (action: AvatarModerationAction) => void;
        friendship?: 'loading' | 'available' | 'pending' | 'incoming' | 'friends';
        respectLeft?: number;
        respectUnlimited?: boolean;
        relationshipType?: number;
    } = $props();
    let peerPage = $state<'actions' | 'moderate' | 'ban' | 'mute' | 'relationship'>(
        'actions',
    );
    const visiblePeerPage = $derived(
        peerPage === 'relationship' && !permissions.no_relationship.visible
            ? 'actions'
            : peerPage,
    );

    const layout = $derived(own ? avatarMenuLayout.own : avatarMenuLayout.peer);
    const entries = $derived.by(() => {
        const available: Partial<
            Record<MenuAction, { visible: boolean; enabled: boolean }>
        > = {};
        const add = (...actions: AvatarMenuAction[]) => {
            for (const action of actions) available[action] = permissions[action];
        };
        if (!own) {
            const addModeration = (...actions: AvatarModerationAction[]) => {
                if (!onmoderation) return;
                for (const action of actions) available[action] = moderation?.[action];
            };
            if (visiblePeerPage === 'actions') {
                add(
                    'whisper',
                    'friend',
                    'ignore',
                    'unignore',
                    'respect',
                    'replenish_respect',
                    'trade',
                );
                available.relationship = permissions.no_relationship;
                if (
                    onmoderation &&
                    moderation &&
                    Object.values(moderation).some(action => action.enabled)
                )
                    available.moderate = { visible: true, enabled: true };
            } else {
                available.actions = { visible: true, enabled: true };
                if (visiblePeerPage === 'relationship') add('no_relationship');
                else if (visiblePeerPage === 'moderate') {
                    addModeration('kick', 'give_rights', 'remove_rights');
                    available.ban_with_duration = moderation?.ban_hour;
                    available.mute = moderation?.mute_2min;
                } else if (peerPage === 'ban')
                    addModeration('ban_hour', 'ban_day', 'perm_ban');
                else addModeration('mute_2min', 'mute_5min', 'mute_10min');
            }
        } else if (page === 'expressions') {
            add('wave', 'laugh', 'blow', '67', 'idle', 'sit', 'stand');
            available.back = { visible: true, enabled: true };
        } else if (page === 'dance') {
            add('dance_stop', 'dance_1', 'dance_2', 'dance_3', 'dance_4');
            available.back = { visible: true, enabled: true };
        } else if (page === 'signs') {
            available.back = { visible: true, enabled: true };
        } else {
            add('change_looks');
            if (permissions.dance_1.visible) available.dance_menu = permissions.dance_1;
            else add('dance', 'dance_stop');
            if (expressionsEnabled)
                available.expressions = {
                    visible: permissions.idle.visible,
                    enabled: permissions.idle.enabled,
                };
            else add('wave');
            available.signs = permissions.sign_0;
        }
        // The source item list arranges visible XML children in XML order.
        return layout.actions.flatMap(action => {
            const id = String(action.name) as MenuAction;
            const permission = available[id];
            return permission?.visible
                ? [
                      {
                          id,
                          enabled: permission.enabled,
                          caption: action.caption.replace(/^\$\{|\}$/g, ''),
                          arrow: action.arrow ?? undefined,
                      },
                  ]
                : [];
        });
    });
    const fallbacks: Partial<Record<MenuAction, string>> = {
        change_looks: 'Change looks',
        whisper: 'Whisper',
        friend: 'Ask to be a Friend',
        trade: 'Trade',
        respect: 'Respect (%count%)',
        replenish_respect: 'More respect',
        relationship: 'Relationship',
        no_relationship: 'Clear relationship',
        ignore: 'Ignore',
        unignore: 'Unignore',
        wave: 'Wave',
        laugh: 'Laugh',
        blow: 'Blow a kiss',
        '67': '67',
        idle: 'Idle',
        sit: 'Sit',
        stand: 'Stand',
        dance: 'Dance',
        dance_stop: 'Stop dancing',
        dance_1: 'Dance 1',
        dance_2: 'Dance 2',
        dance_3: 'Dance 3',
        dance_4: 'Dance 4',
        expressions: 'Actions',
        dance_menu: 'Dance',
        signs: 'Signals',
        back: 'Back',
        moderate: 'Moderate',
        actions: 'Actions',
        kick: 'Kick',
        ban_with_duration: 'Ban',
        mute: 'Mute',
        give_rights: 'Give rights',
        remove_rights: 'Remove rights',
        ban_hour: 'Ban for 1 hour',
        ban_day: 'Ban for 1 day',
        perm_ban: 'Ban permanently',
        mute_2min: 'Mute for 2 minutes',
        mute_5min: 'Mute for 5 minutes',
        mute_10min: 'Mute for 10 minutes',
    };
    const activate = (action: MenuAction) => {
        if (action === 'moderate') peerPage = 'moderate';
        else if (action === 'relationship') peerPage = 'relationship';
        else if (action === 'ban_with_duration') peerPage = 'ban';
        else if (action === 'mute') peerPage = 'mute';
        else if (action === 'actions') peerPage = 'actions';
        else if (moderation && action in moderation)
            onmoderation?.(action as AvatarModerationAction);
        else if (action === 'back') onpage('main');
        else if (action === 'expressions') onpage('expressions');
        else if (action === 'dance_menu') onpage('dance');
        else if (action === 'signs') onpage('signs');
        else onaction(action as AvatarMenuAction);
    };
</script>

<ObjectMenu
    title={name}
    {layout}
    items={entries.map(entry => ({
        id: entry.id,
        label:
            entry.id === 'friend' && friendship !== 'available'
                ? (
                      {
                          loading: 'Loading friends…',
                          pending: 'Request pending',
                          incoming: 'Request received',
                          friends: 'Friends',
                      } as const
                  )[friendship]
                : i18n.t(entry.caption, fallbacks[entry.id], {
                      count: respectUnlimited ? '∞' : String(respectLeft),
                  }),
        enabled: entry.enabled,
        arrow: entry.arrow,
        tone:
            !own &&
            (entry.id === 'moderate' ||
                (entry.id !== 'actions' &&
                    ['moderate', 'ban', 'mute'].includes(visiblePeerPage)))
                ? 'moderation'
                : 'normal',
        appearance: entry.id === 'moderate' ? 'link' : 'button',
    }))}
    onaction={(id: string) => {
        const entry = entries.find(entry => entry.id === id);
        if (entry?.enabled) activate(entry.id);
    }}
>
    {#snippet titleContent()}
        {#if !own && relationshipType > 0 && friendship === 'friends'}
            <span
                class="absolute top-px left-[5px] flex h-[14px] w-[16px] items-center justify-center"
            >
                <img
                    class="pixel-art max-w-none"
                    src="/assets/flash/friends/icon-{relationshipType === 1
                        ? 'heart'
                        : relationshipType === 2
                          ? 'smile'
                          : 'bobba'}.png"
                    alt="{relationshipType === 1
                        ? 'Heart'
                        : relationshipType === 2
                          ? 'Smile'
                          : 'Bobba'} relationship"
                />
            </span>
        {/if}
    {/snippet}
    {#snippet content()}
        {#if own && page === 'signs'}<AvatarSignals {permissions} {onaction} />{/if}
        {#if !own && visiblePeerPage === 'relationship'}<AvatarRelationships
                {permissions}
                {onaction}
            />{/if}
    {/snippet}
</ObjectMenu>
