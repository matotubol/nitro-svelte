import type {
    IAssetAnimationAvatar,
    IAvatarDataContainer,
} from '@nitrodevco/nitro-api';
import { ColorMatrixFilter, type Filter } from 'pixi.js';
import { AdjustmentFilter } from 'pixi-filters';

export class AvatarDataContainer implements IAvatarDataContainer {
    private _ink: number;
    private _bg: number;
    private _fg: number;
    private _rgb: number;
    private _r: number;
    private _g: number;
    private _b: number;
    private _alphaMultiplier: number;
    private _colorMap: Map<string, number[]>;
    private _paletteIsGrayscale: boolean;
    private _colorTransform: Filter | undefined;

    constructor(data: IAssetAnimationAvatar) {
        this._ink = data.ink ?? 0;

        let bg = data.background ?? '';
        let fg = data.foreground ?? '';

        bg = bg.replace('#', '');
        fg = fg.replace('#', '');

        this._bg = parseInt(bg, 16);
        this._fg = parseInt(fg, 16);
        this._rgb = parseInt(fg, 16);
        this._r = (this._rgb >> 16) & 0xff;
        this._g = (this._rgb >> 8) & 0xff;
        this._b = (this._rgb >> 0) & 0xff;
        this._alphaMultiplier = 1;
        this._paletteIsGrayscale = true;

        if (this._ink === 37) {
            this._alphaMultiplier = 0.5;
            this._paletteIsGrayscale = false;
        }

        this._colorMap = this.generatePaletteMapForGrayscale(this._bg, this._fg);
    }

    public get ink(): number {
        return this._ink;
    }

    public get reds(): number[] | undefined {
        return this._colorMap.get('reds');
    }

    public get greens(): number[] | undefined {
        return this._colorMap.get('greens');
    }

    public get blues(): number[] | undefined {
        return this._colorMap.get('blues');
    }

    public get alphas(): number[] | undefined {
        return this._colorMap.get('alphas');
    }

    public get paletteIsGrayscale(): boolean {
        return this._paletteIsGrayscale;
    }

    public get colorTransform(): Filter | undefined {
        // Parsing a library is headless; construct the GPU filter on first render.
        return (this._colorTransform ??= this._paletteIsGrayscale
            ? this.createPaletteFilter()
            : new AdjustmentFilter({
                  red: this._r / 255,
                  green: this._g / 255,
                  blue: this._b / 255,
                  alpha: this._alphaMultiplier,
              }));
    }

    private createPaletteFilter(): ColorMatrixFilter {
        const filter = new ColorMatrixFilter();
        const matrix = filter.matrix;

        // Habbo maps equal-weight grayscale onto the gradient from background to
        // foreground. The identity alpha row preserves the silhouette and antialiasing.
        for (let channel = 0; channel < 3; channel++) {
            const shift = 16 - channel * 8;
            const background = ((this._bg >> shift) & 0xff) / 255;
            const foreground = ((this._fg >> shift) & 0xff) / 255;
            const weight = 0.33 * (foreground - background);
            const row = channel * 5;

            matrix[row] = weight;
            matrix[row + 1] = weight;
            matrix[row + 2] = weight;
            matrix[row + 4] = background;
        }

        filter.matrix = matrix;
        return filter;
    }

    private generatePaletteMapForGrayscale(
        background: number,
        foreground: number,
    ): Map<string, number[]> {
        const bg = this.extractARGB(background);
        const fg = this.extractARGB(foreground);
        const diff = {
            alpha: (fg.alpha - bg.alpha) / 0xff,
            red: (fg.red - bg.red) / 0xff,
            green: (fg.green - bg.green) / 0xff,
            blue: (fg.blue - bg.blue) / 0xff,
        };

        const alphas: number[] = [];
        const colors: number[] = [];
        const current = { ...bg };

        for (let i = 0; i < 256; i++) {
            if (
                current.red === bg.red &&
                current.green === bg.green &&
                current.blue === bg.blue
            )
                current.alpha = 0;

            current.alpha += diff.alpha;
            current.red += diff.red;
            current.green += diff.green;
            current.blue += diff.blue;

            alphas.push(current.alpha << 24);
            colors.push(this.buildARGB(current));
        }

        return new Map([
            ['alphas', alphas],
            ['reds', colors],
            ['greens', colors],
            ['blues', colors],
        ]);
    }

    private extractARGB(color: number) {
        return {
            alpha: (color >> 24) & 0xff,
            red: (color >> 16) & 0xff,
            green: (color >> 8) & 0xff,
            blue: color & 0xff,
        };
    }

    private buildARGB(color: {
        alpha: number;
        red: number;
        green: number;
        blue: number;
    }): number {
        return (
            (color.alpha << 24) | (color.red << 16) | (color.green << 8) | color.blue
        );
    }
}
