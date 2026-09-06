<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
    import type { RoomStage } from '@nitrodevco/nitro-renderer';
    import type { Snippet } from 'svelte';
    import { room } from '#base/core/room/room.state.svelte';
    import { onStageEvent } from '#base/core/stage/stageEvents.svelte';
    import { RoomObjectMenuPosition } from './roomObjectMenuPosition';

    const {
        objectId,
        category = RoomObjectCategoryEnum.Unit,
        children,
    }: {
        objectId: number;
        category?: RoomObjectCategoryEnum;
        children: Snippet;
    } = $props();
    const placement = new RoomObjectMenuPosition();
    const frame: {
        stage?: RoomStage;
        objectId: number;
        category: RoomObjectCategoryEnum;
        hovered: boolean;
    } = {
        objectId: -1,
        category: RoomObjectCategoryEnum.Unit,
        hovered: false,
    };
    let element: HTMLDivElement | undefined;
    $effect(() => {
        frame.stage = room.stage;
        frame.objectId = objectId;
        frame.category = category;
        frame.hovered = false;
        placement.reset();
        if (element) element.style.visibility = 'hidden';
    });
    onStageEvent('frame', () => {
        const stage = frame.stage;
        if (!element || !stage || stage.disposed) return;
        const handle = stage.objects.get(frame.category, frame.objectId);
        const bounds = handle?.screenBounds();
        if (!handle || !bounds) {
            element.style.visibility = 'hidden';
            placement.reset();
            return;
        }
        const location = handle.screenLocation();
        const parent = element.parentElement;
        if (!parent) return;
        const point = placement.place(
            { x: location.x, y: location.y, top: bounds.y, height: bounds.height },
            { width: element.offsetWidth, height: element.offsetHeight },
            { width: parent.clientWidth, height: parent.clientHeight },
            performance.now(),
            frame.hovered,
        );
        element.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
        element.style.setProperty('--object-menu-pointer', `${point.pointer}px`);
        element.dataset.objectMenuPointerDirection = point.direction;
        element.style.visibility = 'visible';
    });
</script>

<div
    role="presentation"
    bind:this={element}
    class="pointer-events-auto invisible absolute top-0 left-0 max-h-full max-w-full"
    onpointerenter={() => (frame.hovered = true)}
    onpointerleave={() => (frame.hovered = false)}
>
    {@render children()}
</div>
