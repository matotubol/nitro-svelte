<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
    import type { RoomStage } from '@nitrodevco/nitro-renderer';
    import { AvatarHeadPosition } from './roomObjectMenuPosition';
    import type { Snippet } from 'svelte';

    import { room } from '#base/features/room/api';
    import { onStageEvent } from '#base/runtime/stage/stageEvents.svelte';

    type Edge = 'top' | 'bottom';

    type Props = {
        category: RoomObjectCategoryEnum;
        objectId: number;
        /** which edge of the object's sprite the overlay hangs off */
        edge?: Edge;
        alignX?: 'bounds' | 'origin';
        children: Snippet;
    };

    const {
        category,
        objectId,
        edge = 'top',
        alignX = 'bounds',
        children,
    }: Props = $props();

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
        alignX: 'bounds' | 'origin';
    } = {
        stage: undefined,
        category: RoomObjectCategoryEnum.Minimum,
        objectId: -1,
        edge: 'top',
        alignX: 'bounds',
    };

    // bind:this to a plain variable for the same reason
    let el: HTMLDivElement | undefined;
    const headPosition = new AvatarHeadPosition();

    $effect(() => {
        frame.stage = room.stage;
        frame.category = category;
        frame.objectId = objectId;
        frame.edge = edge;
        frame.alignX = alignX;
        headPosition.reset();

        // stay hidden until a frame has placed us on the new object, or the overlay
        // flashes at the old one's coordinates for a tick
        if (el) el.style.visibility = 'hidden';
    });

    onStageEvent('frame', () => {
        const stage = frame.stage;

        if (!el || !stage || stage.disposed) return;

        // looked up every frame: the object under an infostand is exactly the one
        // being picked up
        const handle = stage.objects.get(frame.category, frame.objectId);
        const bounds =
            frame.alignX === 'origin'
                ? handle?.avatarScreenBounds()
                : handle?.screenBounds();

        if (!handle || !bounds) {
            el.style.visibility = 'hidden';

            return;
        }

        const x = Math.round(
            frame.alignX === 'origin'
                ? handle.screenLocation().x
                : bounds.x + bounds.width / 2,
        );
        const y = Math.round(
            frame.edge === 'bottom'
                ? bounds.y + bounds.height
                : frame.alignX === 'origin'
                  ? headPosition.top({
                        y: handle.screenLocation().y,
                        top: bounds.y,
                        height: bounds.height,
                    })
                  : bounds.y,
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
