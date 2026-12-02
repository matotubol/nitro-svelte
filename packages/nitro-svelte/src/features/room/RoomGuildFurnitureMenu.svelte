<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import RoomObjectAnchor from '#base/ui/room/RoomObjectAnchor.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { room } from './room.state.svelte';
    import { roomGuildFurniture } from './roomGuildFurniture.state.svelte';
</script>

{#if roomGuildFurniture.menu}
    {@const menu = roomGuildFurniture.menu}
    <RoomObjectAnchor category={RoomObjectCategoryEnum.Floor} objectId={menu.objectId}>
        <section
            class="pointer-events-auto absolute bottom-1 left-0 grid min-w-32 -translate-x-1/2 gap-1 rounded border border-black bg-[#333] p-1 text-center text-xs text-white"
            aria-label={menu.guildName}
        >
            <strong>{menu.guildName}</strong>
            {#if !menu.userIsMember}
                <Button onclick={() => roomGuildFurniture.act('join')}
                    >{i18n.t('group.join', 'Join Group')}</Button
                >
            {/if}
            {#if menu.guildHomeRoomId > 0 && menu.guildHomeRoomId !== room.id}
                <Button onclick={() => roomGuildFurniture.act('home')}
                    >{i18n.t(
                        'widget.furniture.button.go_to_homeroom',
                        'Go to homeroom',
                    )}</Button
                >
            {/if}
            {#if menu.guildHasReadableForum}
                <Button onclick={() => roomGuildFurniture.act('forum')}
                    >{i18n.t(
                        'widget.furniture.button.open_group_forum',
                        'Open group forum',
                    )}</Button
                >
            {/if}
        </section>
    </RoomObjectAnchor>
{/if}
