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
    const grid = avatarMenuLayout.signsGrid;
    let hovered = $state<number | undefined>(undefined);
</script>

<!-- ItemGridController sizes columns by their widest cell and rows by content,
     replacing the exported design-time height. Keep the native bitmap sizes. -->
<div
    class="grid shrink-0"
    style:margin-left="{grid.x}px"
    style:width="{grid.width}px"
    style:grid-template-columns={grid.items
        .slice(0, 3)
        .map(item => `${item.cell.width}px`)
        .join(' ')}
    style:gap="{grid.spacing}px"
    aria-label="Signals"
>
    {#each grid.items as item (item.id)}
        {@const action = `sign_${item.id}` as const}
        <div class="relative overflow-hidden" style:height="{item.cell.height}px">
            <Button
                type="button"
                variant={0}
                disabled={!permissions[action].enabled}
                aria-label={`Signal ${item.id}`}
                class="absolute p-0 text-white"
                style="left:{item.button.x}px;top:{item.button.y}px;width:{item.button
                    .width}px;height:{item.button.height}px"
                tint={hovered === item.id ? '#48a4cd' : '#2d2a27'}
                onpointerenter={() => (hovered = item.id)}
                onpointerleave={() => (hovered = undefined)}
                onfocus={() => (hovered = item.id)}
                onblur={() => (hovered = undefined)}
                onclick={() => onaction(action)}
            >
                {#if 'label' in item}
                    <span
                        class="absolute text-center leading-[17px] font-bold"
                        style:left="{item.label.x}px"
                        style:top="{item.label.y}px"
                        style:width="{item.label.width}px">{item.label.caption}</span
                    >
                {:else if 'bitmap' in item}
                    <span
                        class="absolute flex items-center justify-center"
                        style:left="{item.bitmap.x}px"
                        style:top="{item.bitmap.y}px"
                        style:width="{item.bitmap.width}px"
                        style:height="{item.bitmap.height}px"
                    >
                        <img
                            class="pixel-art max-w-none"
                            src="/assets/images/layouts/{item.bitmap.asset}.png"
                            alt=""
                        />
                    </span>
                {/if}
            </Button>
        </div>
    {/each}
</div>
