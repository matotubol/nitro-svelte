<script lang="ts">
    import Button from '#base/ui/controls/Button.svelte';
    import NineSlice from '#base/ui/surfaces/NineSlice.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    const {
        name,
        accepting,
        onaccept,
        ondecline,
        onclose,
    }: {
        name: string;
        accepting: boolean;
        onaccept: () => void;
        ondecline: () => void;
        onclose: () => void;
    } = $props();
</script>

<!-- instant_friend_request XML: 209px bubble, 90x24 accept button. -->
<section
    class="relative isolate h-[89px] w-[209px] text-[11px] text-white"
    aria-label={`Friend request from ${name}`}
>
    <div class="pointer-events-none absolute inset-0 bottom-[6px] -z-10">
        <NineSlice
            image="var(--bubble-0-default-src)"
            slice="5 5 6 5 fill"
            width="5px 5px 6px 5px"
            tint="#fac919"
        />
    </div>
    <div
        class="request-pointer pointer-events-none absolute bottom-0 h-[9px] w-[13px]"
        style:left="calc(var(--object-menu-pointer, 50%) - 6px)"
    >
        <NineSlice
            image="var(--request-pointer-image, var(--bubblepointerdown-src))"
            slice="0 fill"
            width="0"
            tint="#fac919"
        />
    </div>
    <div class="absolute inset-[6px]">
        <span
            class="request-profile absolute top-[10px] left-[5px] h-[15px] w-[15px]"
            aria-hidden="true"
        ></span>
        <p
            class="absolute top-[5px] left-[25px] m-0 h-[32px] w-[142px] overflow-hidden leading-[16px] font-bold break-words"
        >
            {i18n.t('widget.friendrequest.from', 'Friend request from %username%', {
                username: name,
            })}
        </p>
        <button
            type="button"
            aria-label="Dismiss friend request"
            class="nitro-close-button absolute top-[3px] left-[171px]"
            onclick={onclose}
        ></button>
        <button
            type="button"
            class="absolute top-[46px] left-[8px] leading-[16px] underline disabled:opacity-50"
            disabled={accepting}
            onclick={ondecline}
            >{i18n.t('widget.friendrequest.decline', 'Decline')}</button
        >
        <Button
            variant={3}
            class="absolute top-[42px] left-[99px] h-[24px] w-[90px] p-0 text-[11px] font-bold"
            disabled={accepting}
            onclick={onaccept}
            ><span
                class="request-tick absolute top-[5px] left-[6px] h-[15px] w-[16px]"
                aria-hidden="true"
            ></span>
            <span
                class="absolute top-[3px] left-[23px] w-[65px] text-center leading-[16px]"
                >{accepting
                    ? 'Accepting…'
                    : i18n.t('widget.friendrequest.accept', 'Accept')}</span
            ></Button
        >
    </div>
</section>

<style>
    .request-profile {
        background: url('/assets/images/layouts/avatar_menu_icon_21.png') center
            no-repeat;
        image-rendering: pixelated;
    }
    .request-tick {
        background: #00aa00;
        mask: url('/assets/images/layouts/avatar_menu_icon_8.png') center no-repeat;
    }
    :global([data-object-menu-pointer-direction='up']) .request-pointer {
        top: 0;
        bottom: auto;
        --request-pointer-image: var(--bubblepointerup-src);
    }
</style>
