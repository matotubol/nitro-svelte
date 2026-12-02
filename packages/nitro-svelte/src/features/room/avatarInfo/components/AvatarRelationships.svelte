<script lang="ts">
    import Button from '#base/ui/controls/Button.svelte';
    import type {
        AvatarMenuAction,
        avatarMenuPermissions,
    } from '../avatarMenuPermissions';
    import { avatarMenuLayout } from '../layouts/avatarMenuLayout';

    const {
        permissions,
        onaction,
    }: {
        permissions: ReturnType<typeof avatarMenuPermissions>;
        onaction: (action: AvatarMenuAction) => void;
    } = $props();
    const grid = avatarMenuLayout.relationshipsGrid;
    let hovered = $state<number | undefined>(undefined);
</script>

<!-- avatarMenu.xml relationship_grid: three native bitmap buttons in XML order. -->
<div
    class="flex shrink-0"
    style:margin-left="{grid.x}px"
    style:gap="{grid.spacing}px"
    aria-label="Relationship"
>
    {#each grid.items as item (item.id)}
        {@const action = item.name}
        <div
            class="relative overflow-hidden"
            style:width="{item.cell.width}px"
            style:height="{item.cell.height}px"
        >
            <Button
                family="containerButton"
                variant={item.button.style}
                class="absolute p-0"
                style="left:{item.button.x}px;top:{item.button.y}px;width:{item.button
                    .width}px;height:{item.button.height}px"
                tint={hovered === item.id ? '#48a4cd' : item.button.color}
                aria-label={item.id === 1
                    ? 'Heart relationship'
                    : item.id === 2
                      ? 'Smile relationship'
                      : 'Bobba relationship'}
                disabled={!permissions[action].enabled}
                onpointerenter={() => (hovered = item.id)}
                onpointerleave={() => (hovered = undefined)}
                onfocus={() => (hovered = item.id)}
                onblur={() => (hovered = undefined)}
                onclick={() => onaction(action)}
            >
                <span
                    class="absolute flex items-center justify-center"
                    style:left="{item.bitmap.x}px"
                    style:top="{item.bitmap.y}px"
                    style:width="{item.bitmap.width}px"
                    style:height="{item.bitmap.height}px"
                >
                    <img
                        class="pixel-art max-w-none"
                        src={'/assets/flash/profile/icons/' +
                            item.bitmap.asset +
                            '.png'}
                        alt=""
                    />
                </span>
            </Button>
        </div>
    {/each}
</div>
