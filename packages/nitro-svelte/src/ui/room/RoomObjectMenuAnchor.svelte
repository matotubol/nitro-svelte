<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
    import type { RoomStage } from '@nitrodevco/nitro-renderer';
    import type { Snippet } from 'svelte';
    import { room } from '#base/features/room/api';
    import { onStageEvent } from '#base/runtime/stage/stageEvents.svelte';
    import {
        FriendRequestPosition,
        RoomObjectMenuPosition,
    } from './roomObjectMenuPosition';

    const {
        objectId,
        category = RoomObjectCategoryEnum.Unit,
        placement = 'menu',
        children,
    }: {
        objectId: number;
        category?: RoomObjectCategoryEnum;
        children: Snippet;
        placement?: 'request' | 'menu';
    } = $props();
    const menuPosition = new RoomObjectMenuPosition();
    const requestPosition = new FriendRequestPosition();
    let pressed = false;
    const frame: {
        stage?: RoomStage;
        objectId: number;
        category: RoomObjectCategoryEnum;
        hovered: boolean;
        placement: 'request' | 'menu';
    } = {
        objectId: -1,
        category: RoomObjectCategoryEnum.Unit,
        hovered: false,
        placement: 'menu',
    };
    let element: HTMLDivElement | undefined;
    $effect(() => {
        frame.stage = room.stage;
        frame.objectId = objectId;
        frame.category = category;
        frame.hovered = false;
        frame.placement = placement;
        pressed = false;
        requestPosition.reset();
        menuPosition.reset();
        if (element) element.style.visibility = 'hidden';
    });
    onStageEvent('frame', () => {
        const stage = frame.stage;
        if (!element || !stage || stage.disposed) return;
        const handle = stage.objects.get(frame.category, frame.objectId);
        const bounds = handle?.avatarScreenBounds();
        if (!handle || !bounds) {
            element.style.visibility = 'hidden';
            menuPosition.reset();
            requestPosition.reset();
            return;
        }
        const location = handle.screenLocation();
        const parent = element.parentElement;
        if (!parent) return;
        const size = { width: element.offsetWidth, height: element.offsetHeight };
        const point =
            frame.placement === 'request'
                ? requestPosition.place(bounds, size, frame.hovered || pressed)
                : menuPosition.place(
                      {
                          x: location.x,
                          y: location.y,
                          top: bounds.y,
                          height: bounds.height,
                      },
                      size,
                      { width: parent.clientWidth, height: parent.clientHeight },
                      frame.hovered,
                  );
        element.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
        element.style.setProperty('--object-menu-pointer', `${point.pointer}px`);
        element.dataset.objectMenuPointerDirection = point.direction;
        element.style.visibility = 'visible';
    });
</script>

<svelte:window
    onpointerup={() => (pressed = false)}
    onpointercancel={() => (pressed = false)}
/>
<div
    role="presentation"
    onpointerdown={() => (pressed = true)}
    bind:this={element}
    class="pointer-events-auto invisible absolute top-0 left-0 max-h-full max-w-full"
    onpointerenter={() => (frame.hovered = true)}
    onpointerleave={() => (frame.hovered = false)}
>
    {@render children()}
</div>
