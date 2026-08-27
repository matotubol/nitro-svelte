<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
    import type { RoomStage } from '@nitrodevco/nitro-renderer';
    import type { Snippet } from 'svelte';

    import { room } from '#base/core/room/room.state.svelte';
    import { onStageEvent } from '#base/core/stage/stageEvents.svelte';

    type Edge = 'top' | 'bottom';

    type Props = {
        category: RoomObjectCategoryEnum;
        objectId: number;
        /** which edge of the object's sprite the overlay hangs off */
        edge?: Edge;
        children: Snippet;
    };

    const { category, objectId, edge = 'top', children }: Props = $props();

    /*
     * A zero-size element pinned to a room object, so anything inside it positions
     * against the object instead of the viewport. Its position never touches $state
     * (rule 6): panning costs one style write per overlay and no re-render.
     */

    // Un-runed on purpose: the frame callback runs off the engine ticker and reads only
    // this box, which one $effect mirrors the reactive inputs into.
    const frame: {
        stage: RoomStage | undefined;
        category: RoomObjectCategoryEnum;
        objectId: number;
        edge: Edge;
    } = {
        stage: undefined,
        category: RoomObjectCategoryEnum.Minimum,
        objectId: -1,
        edge: 'top',
    };

    // bind:this to a plain variable for the same reason
    let el: HTMLDivElement | undefined;

    $effect(() => {
        frame.stage = room.stage;
        frame.category = category;
        frame.objectId = objectId;
        frame.edge = edge;

        // stay hidden until a frame has placed us on the new object, or the overlay
        // flashes at the old one's coordinates for a tick
        if (el) el.style.visibility = 'hidden';
    });

    onStageEvent('frame', () => {
        const stage = frame.stage;

        if (!el || !stage || stage.disposed) return;

        // looked up every frame: the object under an infostand is exactly the one
        // being picked up
        const bounds = stage.objects
            .get(frame.category, frame.objectId)
            ?.screenBounds();

        if (!bounds) {
            el.style.visibility = 'hidden';

            return;
        }

        const x = Math.round(bounds.x + bounds.width / 2);
        const y = Math.round(
            frame.edge === 'top' ? bounds.y : bounds.y + bounds.height,
        );

        // transform rather than left/top: no layout pass, and centring is the child's
        // CSS problem, so nothing is measured per frame
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        el.style.visibility = 'visible';
    });
</script>

<div bind:this={el} class="room-object-anchor">
    {@render children()}
</div>

<style>
    .room-object-anchor {
        position: absolute;
        top: 0;
        left: 0;
        /* zero-size: it is a coordinate, not a box. Children position against it */
        width: 0;
        height: 0;
        /* hidden until the first frame lands, so nothing appears at 0,0 */
        visibility: hidden;
    }
</style>
