// Development-only comparison: no production imports or game session required.
const fixtureUrl = new URL('/scripts/reviews/badge-glow-reference/', location.origin);
const size = 80;
const biases = [0, -0.5 / 255, -0.49 / 255];

const canvas = () => {
    const result = document.createElement('canvas');
    result.width = result.height = size;
    return result;
};

const loadImage = async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
};

const pixels = image => {
    const result = canvas();
    result.getContext('2d').drawImage(image, 0, 0);
    return result.getContext('2d').getImageData(0, 0, size, size);
};

const projectAlpha = data => {
    const result = new ImageData(size, size);
    for (let index = 0; index < data.data.length; index += 4) {
        result.data[index + 3] = data.data[index];
    }
    const image = canvas();
    image.getContext('2d').putImageData(result, 0, 0);
    return image.toDataURL();
};

const kernel = width => {
    const fixedWidth = Math.floor(width * 65536) / 65536;
    const radius = (fixedWidth - 1) / 2;
    const full = Math.ceil(radius) - 1;
    const edge = Math.floor((radius - full) * 255) / 255;
    return Array.from({ length: 9 }, (_, index) => {
        const distance = Math.abs(index - 4);
        return distance <= full ? 1 : distance === full + 1 ? edge : 0;
    });
};

const render = async (source, width, quality, bias, background) => {
    const fixedWidth = Math.floor(width * 65536) / 65536;
    const stages = Array.from(
        { length: quality },
        (_, pass) =>
            `<feConvolveMatrix in="${pass === 0 ? 'SourceGraphic' : `pass${pass - 1}`}"
            order="9 1" kernelMatrix="${kernel(width).join(' ')}"
            divisor="${fixedWidth}" bias="${bias}" targetX="4" targetY="0"
            edgeMode="none" preserveAlpha="false" result="pass${pass}"/>`,
    ).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
        <defs><filter id="blur" filterUnits="userSpaceOnUse"
            primitiveUnits="userSpaceOnUse" x="0" y="0" width="80" height="80"
            color-interpolation-filters="sRGB">${stages}</filter></defs>
        <image href="${source}" width="80" height="80" filter="url(#blur)"/>
    </svg>`;
    const blobUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
        const image = await loadImage(blobUrl);
        const result = canvas();
        const context = result.getContext('2d');
        if (background) {
            context.fillStyle = background;
            context.fillRect(0, 0, size, size);
        }
        context.drawImage(image, 0, 0);
        return { canvas: result, data: context.getImageData(0, 0, size, size) };
    } finally {
        URL.revokeObjectURL(blobUrl);
    }
};

const compare = (actual, expected, alpha) => {
    const channel = alpha ? 3 : 0;
    let absoluteError = 0;
    let maxError = 0;
    let differingPixels = 0;
    let opaquePixels = 0;
    let erodedOpaquePixels = 0;
    let opaqueMinimum = 255;
    const difference = new ImageData(size, size);
    for (let index = 0; index < actual.data.length; index += 4) {
        const reference = expected.data[index];
        const value = actual.data[index + channel];
        const error = Math.abs(value - reference);
        absoluteError += error;
        maxError = Math.max(maxError, error);
        differingPixels += error !== 0 ? 1 : 0;
        if (reference === 255) {
            opaquePixels++;
            erodedOpaquePixels += value < 255 ? 1 : 0;
            opaqueMinimum = Math.min(opaqueMinimum, value);
        }
        difference.data[index] = value < reference ? Math.min(255, error * 32) : 0;
        difference.data[index + 1] = value > reference ? Math.min(255, error * 32) : 0;
        difference.data[index + 3] = 255;
    }
    const preview = canvas();
    preview.getContext('2d').putImageData(difference, 0, 0);
    return {
        stats: {
            maxError,
            meanAbsoluteError: absoluteError / (size * size),
            differingPixels,
            opaquePixels,
            erodedOpaquePixels,
            opaqueMinimum: opaquePixels ? opaqueMinimum : null,
        },
        preview,
    };
};

const addSample = (parent, label, image) => {
    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    caption.textContent = label;
    figure.append(image, caption);
    parent.append(figure);
};

const partialInput = () => {
    const image = new ImageData(size, size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const index = (y * size + x) * 4;
            const value =
                x >= 8 && x < 72 && y >= 8 && y < 72 ? (x < 40 ? 128 : 255) : 0;
            image.data[index] = image.data[index + 1] = image.data[index + 2] = value;
            image.data[index + 3] = 255;
        }
    }
    return image;
};

// A model diagnostic, deliberately not labelled as independently captured Flash alpha.
const modelAlpha = (input, width, quality) => {
    const weights = kernel(width);
    const divisor = Math.floor(width * 65536) / 65536;
    let values = Array.from(
        { length: size * size },
        (_, index) => input.data[index * 4],
    );
    for (let pass = 0; pass < quality; pass++) {
        values = values.map((_, index) => {
            const x = index % size;
            let total = 0;
            for (let offset = 0; offset < 9; offset++) {
                const sampleX = x + offset - 4;
                if (sampleX >= 0 && sampleX < size)
                    total += values[index + offset - 4] * weights[offset];
            }
            return Math.floor(total / divisor);
        });
    }
    const output = new ImageData(size, size);
    for (let index = 0; index < values.length; index++) {
        output.data[index * 4] =
            output.data[index * 4 + 1] =
            output.data[index * 4 + 2] =
                values[index];
        output.data[index * 4 + 3] = 255;
    }
    return output;
};

const run = async () => {
    const metadata = await (await fetch(new URL('sources.json', fixtureUrl))).json();
    const source = pixels(await loadImage(new URL('input.png', fixtureUrl)));
    const cases = await Promise.all(
        metadata.cases.map(async entry => ({
            ...entry,
            input: source,
            expected: pixels(await loadImage(new URL(`${entry.name}.png`, fixtureUrl))),
        })),
    );
    const partial = partialInput();
    for (const { name, width, quality } of metadata.cases) {
        cases.push({
            name: `${name}-partial-alpha-model`,
            width,
            quality,
            alpha: true,
            input: partial,
            expected: modelAlpha(partial, width, quality),
        });
    }
    const table = document.createElement('table');
    table.innerHTML =
        '<thead><tr><th>Case</th><th>Bias</th><th>Channel error</th>' +
        '<th>Opaque reference pixels</th><th>Reference / browser / error ×32</th></tr></thead>';
    const body = table.createTBody();
    const report = [];
    document.getElementById('results').append(table);
    document.getElementById('environment').textContent =
        `${navigator.userAgent}; DPR ${devicePixelRatio}; source ${metadata.commit}`;
    for (const entry of cases) {
        const alpha = Boolean(entry.alpha);
        for (const background of alpha ? [null] : ['#000', '#fff']) {
            const inputCanvas = canvas();
            inputCanvas.getContext('2d').putImageData(entry.input, 0, 0);
            const url = alpha ? projectAlpha(entry.input) : inputCanvas.toDataURL();
            for (const bias of biases) {
                const actual = await render(
                    url,
                    entry.width,
                    entry.quality,
                    bias,
                    background,
                );
                const { stats, preview } = compare(actual.data, entry.expected, alpha);
                const result = {
                    name: entry.name,
                    channel: alpha ? 'alpha model' : 'Flash RGB',
                    background,
                    opaquePlateau: {
                        expected: entry.expected.data[(40 * size + 56) * 4],
                        actual: actual.data.data[
                            (40 * size + 56) * 4 + (alpha ? 3 : 0)
                        ],
                    },
                    bias,
                    ...stats,
                };
                report.push(result);
                const row = body.insertRow();
                row.insertCell().textContent = `${entry.name} · ${result.channel} ${background ?? ''}`;
                row.insertCell().textContent =
                    bias === 0 ? '0' : `${(bias * 255).toFixed(2)}/255`;
                row.insertCell().textContent = `max ${stats.maxError}; mean ${stats.meanAbsoluteError.toFixed(4)}; ${stats.differingPixels}/6400 differ`;
                row.insertCell().textContent = `${stats.erodedOpaquePixels}/${stats.opaquePixels} eroded; minimum ${stats.opaqueMinimum ?? 'n/a'}`;
                const samples = row.insertCell();
                samples.className = 'samples';
                const reference = canvas();
                reference.getContext('2d').putImageData(entry.expected, 0, 0);
                addSample(
                    samples,
                    alpha ? 'Model alpha' : 'Flash screenshot',
                    reference,
                );
                const shown = canvas();
                const shownPixels = new ImageData(
                    new Uint8ClampedArray(actual.data.data),
                    size,
                    size,
                );
                if (alpha) {
                    for (let index = 0; index < shownPixels.data.length; index += 4) {
                        shownPixels.data[index] =
                            shownPixels.data[index + 1] =
                            shownPixels.data[index + 2] =
                                shownPixels.data[index + 3];
                        shownPixels.data[index + 3] = 255;
                    }
                }
                shown.getContext('2d').putImageData(shownPixels, 0, 0);
                addSample(samples, 'Browser channel', shown);
                addSample(samples, 'red lower / green higher', preview);
            }
        }
    }
    document.getElementById('json').textContent = JSON.stringify(
        { commit: metadata.commit, results: report },
        null,
        2,
    );
    document.getElementById('status').textContent =
        `Complete: ${report.length} comparisons. Flash screenshot comparisons and alpha model diagnostics are labelled separately.`;
};

run().catch(error => {
    document.getElementById('status').textContent = `Failed: ${error.message}`;
});
