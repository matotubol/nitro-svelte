<script lang="ts">
    type Props = {
        name: string;
    };

    const { name }: Props = $props();
</script>

<!-- Sits inside a RoomObjectAnchor, so `bottom: 0` puts it on top of the object and
     the -50% shift centres it without anything being measured per frame. -->
<div class="name-bubble">{name}</div>

<style>
    .name-bubble {
        position: absolute;
        bottom: 0.5rem;
        left: 0;
        transform: translateX(-50%);
        max-width: 12rem;
        overflow: hidden;
        padding: 0.125rem 0.5rem;
        border-radius: 0.625rem;
        background: rgba(0, 0, 0, 0.65);
        color: #fff;
        font-size: 0.6875rem;
        line-height: 1.25rem;
        white-space: nowrap;
        text-overflow: ellipsis;
        pointer-events: none;
        user-select: none;
    }
</style>
