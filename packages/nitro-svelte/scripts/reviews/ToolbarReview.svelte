<script lang="ts">
    import { friends } from '../../src/features/friends/api';
    import { AvatarGenderType } from '@nitrodevco/nitro-api';
    import ToolbarView from '../../src/app/toolbar/ToolbarView.svelte';
    import { ChatInput } from '../../src/features/room';
    import { room } from '../../src/features/room/api';
    import { user } from '../../src/features/user/api';
    import { onMount } from 'svelte';
    let width = $state<number>();
    onMount(() => {
        user.setUserInfo({
            ...user.info,
            name: 'Alice',
            figure: 'hd-180-1.hr-100-40.ch-210-66.lg-270-82.sh-290-80',
        });
    });
    function seed(count: number) {
        friends.reset();
        const summaries = Array.from({ length: count }, (_, index) => ({
            playerId: index + 1,
            name: ['Alice', 'Bob', 'Charlie'][index] ?? `Friend ${index + 1}`,
            figure: 'hd-180-1.hr-100-40.ch-210-66.lg-270-82.sh-290-80',
            gender: AvatarGenderType.Male,
            isOnline: true,
            canFollow: index !== 1,
            motto: 'Hello there!',
        }));
        friends.receiveFragment(
            1,
            0,
            summaries.map(friend => friend.playerId),
            {},
            summaries,
        );
    }
</script>

<div class="p-2 text-white">
    <button onclick={() => (room.phase = 'idle')}>Hotel view</button>
    <button onclick={() => (room.phase = 'ready')}>Room view</button>
    <button onclick={() => (width = undefined)}>Viewport width</button>
    <button onclick={() => (width = 1600)}>Wide</button>
    <button onclick={() => (width = 900)}>Narrow</button>
    <button onclick={() => seed(0)}>No friends</button>
    <button onclick={() => seed(1)}>One online</button>
    <button onclick={() => seed(12)}>Many online</button>
</div>
<div
    id="ui-container"
    class="absolute top-[40px] left-0 h-[500px] w-full overflow-hidden bg-[#568192]"
    style:width={width === undefined ? undefined : `${width}px`}
>
    <ToolbarView
        >{#snippet chat()}{#if room.isInRoom}<ChatInput />{/if}{/snippet}</ToolbarView
    >
</div>
