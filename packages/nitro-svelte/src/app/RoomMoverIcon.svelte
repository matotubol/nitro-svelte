<script lang="ts">
    import { room } from '#base/features/room/api';
    import { roomBuild } from '#base/features/room/api';
    import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';

    /*
     * The legacy overlay_icon_sprite: a DOM overlay rather than a room object, because it
     * belongs to the cursor and must not pan or scale with the camera. Position rides the
     * pointer stream straight into a style write, never $state (rule 6).
     */

    let element = $state<HTMLDivElement>();

    // plain locals, deliberately outside reactivity
    let node: HTMLDivElement | undefined;
    let pointerX = -1000;
    let pointerY = -1000;

    const park = (): void => {
        if (node) node.style.transform = `translate(${pointerX}px, ${pointerY}px)`;
    };

    // Tracked unconditionally: an icon that appears mid-gesture has to know where the
    // cursor already is, or it flashes at its parking spot until the next move.
    onRoomEvent(
        () => room.stage,
        'pointer',
        event => {
            pointerX = event.screen.x;
            pointerY = event.screen.y;

            park();
        },
    );

    // re-park when the element appears or the image is replaced
    $effect(() => {
        void roomBuild.moverIcon;

        node = element;

        park();
    });
</script>

{#if roomBuild.moverIcon && roomBuild.isMoverIconVisible}
    <div
        bind:this={element}
        class="pixel-art pointer-events-none absolute top-0 left-0 z-20 bg-no-repeat"
        style:width="{roomBuild.moverIcon.width}px"
        style:height="{roomBuild.moverIcon.height}px"
        style:margin-left="{-roomBuild.moverIcon.width / 2}px"
        style:margin-top="{-roomBuild.moverIcon.height / 2}px"
        style:background-image="url({roomBuild.moverIcon.url})"
        style:transform="translate(-1000px, -1000px)"
    ></div>
{/if}
