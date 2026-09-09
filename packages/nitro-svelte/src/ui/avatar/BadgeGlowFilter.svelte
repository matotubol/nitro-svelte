<script lang="ts">
    import {
        BADGE_GLOW_DURATION_MS,
        BADGE_GLOW_KEY_TIMES,
        BADGE_GLOW_STRENGTHS,
        badgeGlowBlurKernel,
        badgeGlowParameters,
        badgeGlowTintMatrix,
    } from '#base/theme/skins/badgeRarity';
    const { id, color }: { id: string; color: number } = $props();
    const hex = $derived('#' + color.toString(16).padStart(6, '0'));
    const duration = BADGE_GLOW_DURATION_MS + 'ms';
    const outer = BADGE_GLOW_STRENGTHS.map(strength =>
        badgeGlowParameters(strength, false),
    );
    const inner = BADGE_GLOW_STRENGTHS.map(strength =>
        badgeGlowParameters(strength, true),
    );
    const tint = $derived(
        BADGE_GLOW_STRENGTHS.map(strength => badgeGlowTintMatrix(color, strength)).join(
            ';',
        ),
    );
</script>

<svg width="0" height="0" class="pointer-events-none absolute" aria-hidden="true">
    <defs>
        <filter
            {id}
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
            color-interpolation-filters="sRGB"
        >
            {#snippet animate(attributeName: string, values: string)}
                <animate
                    {attributeName}
                    {values}
                    dur={duration}
                    calcMode="discrete"
                    keyTimes={BADGE_GLOW_KEY_TIMES}
                />
            {/snippet}
            {#snippet blur(
                input: string,
                result: string,
                parameters: typeof outer,
                order: number,
            )}
                {@const kernels = parameters
                    .map(frame => badgeGlowBlurKernel(frame.width, order))
                    .join(';')}
                {@const divisors = parameters.map(frame => frame.width).join(';')}
                <feConvolveMatrix
                    in={input}
                    order="{order} 1"
                    kernelMatrix={badgeGlowBlurKernel(parameters[0].width, order)}
                    divisor={parameters[0].width}
                    edgeMode="none"
                    kernelUnitLength="1"
                    result={result + '-x'}
                >
                    {@render animate('kernelMatrix', kernels)}
                    {@render animate('divisor', divisors)}
                </feConvolveMatrix>
                <feConvolveMatrix
                    in={result + '-x'}
                    order="1 {order}"
                    kernelMatrix={badgeGlowBlurKernel(parameters[0].width, order)}
                    divisor={parameters[0].width}
                    edgeMode="none"
                    kernelUnitLength="1"
                    {result}
                >
                    {@render animate('kernelMatrix', kernels)}
                    {@render animate('divisor', divisors)}
                </feConvolveMatrix>
            {/snippet}

            <!-- Flash quality=2: two box passes, each horizontal then vertical. -->
            {@render blur('SourceAlpha', 'outerBlur1', outer, 9)}
            {@render blur('outerBlur1', 'outerBlur2', outer, 9)}
            <feComponentTransfer in="outerBlur2" result="outerAlpha">
                <feFuncA type="linear" slope={outer[0].strength}>
                    {@render animate(
                        'slope',
                        outer.map(frame => frame.strength).join(';'),
                    )}
                </feFuncA>
            </feComponentTransfer>
            <feFlood flood-color={hex} flood-opacity="0" result="outerColor">
                {@render animate(
                    'flood-opacity',
                    outer.map(frame => frame.alpha).join(';'),
                )}
            </feFlood>
            <feComposite
                in="outerColor"
                in2="outerAlpha"
                operator="in"
                result="outer"
            />
            <feMerge result="outerResult">
                <feMergeNode in="outer" />
                <feMergeNode in="SourceGraphic" />
            </feMerge>

            <!-- Filters are sequential: the inner glow reads the OUTER result's alpha. -->
            {@render blur('outerResult', 'innerBlur', inner, 5)}
            <feComponentTransfer in="innerBlur" result="innerAlpha">
                <feFuncA
                    type="linear"
                    slope={-inner[0].strength}
                    intercept={inner[0].strength}
                >
                    {@render animate(
                        'slope',
                        inner.map(frame => -frame.strength).join(';'),
                    )}
                    {@render animate(
                        'intercept',
                        inner.map(frame => frame.strength).join(';'),
                    )}
                </feFuncA>
            </feComponentTransfer>
            <feFlood flood-color={hex} flood-opacity="0" result="innerColor">
                {@render animate(
                    'flood-opacity',
                    inner.map(frame => frame.alpha).join(';'),
                )}
            </feFlood>
            <feComposite
                in="innerColor"
                in2="innerAlpha"
                operator="in"
                result="inner"
            />
            <!-- Source-atop preserves the input alpha, including semitransparent badge edges. -->
            <feComposite
                in="inner"
                in2="outerResult"
                operator="atop"
                result="innerResult"
            />
            <feColorMatrix
                in="innerResult"
                type="matrix"
                values={badgeGlowTintMatrix(color, 0)}
            >
                {@render animate('values', tint)}
            </feColorMatrix>
        </filter>
    </defs>
</svg>
