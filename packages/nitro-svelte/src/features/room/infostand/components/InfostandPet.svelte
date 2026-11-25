<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { NitroLogger, PetType } from '@nitrodevco/nitro-api';
    import type { PetInfoMessageType } from '@nitrodevco/nitro-packets';

    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import type { RoomUnit } from '../../roomUnits.state.svelte';
    import { infostand } from '../infostand.state.svelte';
    import InfostandActions from './InfostandActions.svelte';
    import InfostandPanel from './InfostandPanel.svelte';
    import InfostandPetStat from './InfostandPetStat.svelte';

    const {
        unit,
        info,
        onclose,
        onbuyfood,
        previewImage,
    }: {
        unit: RoomUnit;
        info?: PetInfoMessageType;
        onclose: () => void;
        onbuyfood: () => void;
        previewImage?: string;
    } = $props();

    const petType = $derived(Number.parseInt(unit.figure, 10));
    const plant = $derived(petType === PetType.MONSTERPLANT);
    const breed = $derived(
        info ? i18n.t(`pet.breed.${petType}.${info.breedId}`, '') : '',
    );
    const skill = $derived(
        info &&
            petType === PetType.HORSE &&
            config.values['pet.enhancements.enabled'] === true
            ? Math.min(
                  4,
                  info.skillThresholds.filter(level => level > 0 && info.level >= level)
                      .length,
              )
            : undefined,
    );
    const showRarity = $derived(
        (plant || petType === PetType.GNOME) && info && info.rarityLevel >= 0,
    );
    const actions = $derived(
        info && !plant
            ? [
                  {
                      id: 'buy-food',
                      label: i18n.t('infostand.button.buyfood', 'Buy food'),
                      run: onbuyfood,
                  },
              ]
            : [],
    );
    let image = $state<string>();

    $effect(() => {
        const figure = unit.figure;
        const supplied = previewImage;
        if (supplied) {
            image = supplied;
            return;
        }
        if (!figure) return;
        const controller = new AbortController();
        infostand
            .petImage(figure)
            .then(result => {
                if (!controller.signal.aborted) image = result?.url;
            })
            .catch(error => {
                if (!controller.signal.aborted)
                    NitroLogger.warn('Infostand pet image failed', error);
            });
        return () => controller.abort();
    });

    const timeText = (seconds: number): string => {
        const total = Math.max(0, Math.floor(seconds));
        const minutes = Math.floor(total / 60);
        return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    };
</script>

<div class="flex max-w-full flex-col items-end gap-[10px]">
    <InfostandPanel title={info?.name || unit.name} kind="pet" {onclose}>
        {#if breed}<p class="text-center">
                <FlashLabel
                    text={breed}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    center
                    wrap={13}
                />
            </p>{/if}
        <div class="relative flex h-[83px] items-start">
            <div class="grid h-[83px] w-20 shrink-0 place-items-center overflow-hidden">
                {#if image}<img class="pixel-art max-w-none" src={image} alt="" />{/if}
            </div>
            {#if showRarity && info}
                <span
                    class="text-style-u-bold absolute bottom-0 left-0 grid h-7 w-9 place-items-start justify-center bg-[url('/assets/flash/infostand/rarity-level.png')] pt-[3px] text-[#333300]"
                >
                    <FlashLabel
                        text={String(info.rarityLevel)}
                        textStyle="u_bold"
                        onloadfont={loadFlashFont}
                        color={0x333300}
                        center
                    />
                </span>
            {/if}
            {#if info && !plant}
                <div
                    class="flex min-w-0 flex-1 flex-col items-center gap-[6px] pt-[10px] text-center"
                >
                    <p>
                        <FlashLabel
                            text={i18n.t('pet.level', 'Level %level%/%maxlevel%', {
                                level: String(info.level),
                                maxlevel: String(info.maxLevel),
                            })}
                            textStyle="regular_advanced"
                            onloadfont={loadFlashFont}
                            color={0xffffff}
                            center
                            wrap={13}
                        />
                    </p>
                    {#if skill !== undefined}
                        <p class="text-[#a4a4a4]">
                            <FlashLabel
                                text={i18n.t(
                                    `infostand.pet.text.skill.${petType}`,
                                    'Skill level',
                                )}
                                textStyle="regular_advanced"
                                onloadfont={loadFlashFont}
                                color={0xa4a4a4}
                                center
                                wrap={13}
                            />
                        </p>
                        <img
                            class="pixel-art"
                            src="/assets/flash/infostand/pets/skill-{skill}.png"
                            alt=""
                        />
                    {/if}
                </div>
            {/if}
        </div>
        {#if info}
            {#if plant}
                <InfostandPetStat
                    kind="wellbeing"
                    label={i18n.t('infostand.pet.text.wellbeing', 'Wellbeing')}
                    value={info.remainingWellBeingSeconds}
                    maximum={info.maxWellBeingSeconds}
                    valueText={timeText(info.remainingWellBeingSeconds)}
                />
                {#if info.remainingGrowingSeconds > 0}
                    <p class="mx-2.5 mt-1">
                        <FlashLabel
                            text={`${i18n.t('infostand.pet.text.growth', 'Growth')} ${timeText(info.remainingGrowingSeconds)}`}
                            textStyle="regular_advanced"
                            onloadfont={loadFlashFont}
                            color={0xffffff}
                            wrap={13}
                        />
                    </p>
                {/if}
            {:else}
                <InfostandPetStat
                    kind="happiness"
                    label={i18n.t('infostand.pet.text.happiness', 'Happiness')}
                    value={info.nutrition}
                    maximum={info.maxNutrition}
                />
                <InfostandPetStat
                    kind="experience"
                    label={i18n.t('infostand.pet.text.experience', 'Experience')}
                    value={info.experience}
                    maximum={info.experienceRequiredToLevel}
                />
                <InfostandPetStat
                    kind="energy"
                    label={i18n.t('infostand.pet.text.energy', 'Energy')}
                    value={info.energy}
                    maximum={info.maxEnergy}
                />
                <p class="mx-2.5 mt-2 flex min-h-[21px] items-center gap-0.5">
                    <FlashLabel
                        text={i18n.t('infostand.text.petrespect', 'Respect: %count%', {
                            count: String(info.respect),
                        })}
                        textStyle="regular_advanced"
                        onloadfont={loadFlashFont}
                        color={0xffffff}
                        class="min-w-0"
                        truncate
                    />
                    <img
                        class="pixel-art"
                        src="/assets/flash/infostand/pets/petting.png"
                        alt=""
                        width="13"
                        height="21"
                    />
                </p>
            {/if}
            {#if showRarity}
                <p class="mx-2.5 mt-1">
                    <FlashLabel
                        text={i18n.t(
                            'infostand.pet.text.raritylevel',
                            'Rarity level: %level%',
                            {
                                level: i18n.t(
                                    `infostand.pet.raritylevel.${info.rarityLevel}`,
                                    String(info.rarityLevel),
                                ),
                            },
                        )}
                        textStyle="regular_advanced"
                        onloadfont={loadFlashFont}
                        color={0xffffff}
                        wrap={13}
                    />
                </p>
            {/if}
            <p class="text-center">
                <FlashLabel
                    text={i18n.t('pet.age', 'Age: %age% days', {
                        age: String(info.age),
                    })}
                    textStyle="regular_advanced"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    center
                    wrap={13}
                />
            </p>
            {#if info.ownerName}
                <p class="text-center break-words">
                    <FlashLabel
                        text={i18n.t('infostand.text.petowner', 'Owner: %name%', {
                            name: info.ownerName,
                        })}
                        textStyle="regular_advanced"
                        onloadfont={loadFlashFont}
                        color={0xffffff}
                        center
                        wrap={13}
                    />
                </p>
            {/if}
        {/if}
    </InfostandPanel>
    <InfostandActions {actions} compact />
</div>
