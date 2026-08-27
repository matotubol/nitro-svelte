import type { Texture } from 'pixi.js';
import { Container, Sprite, Text } from 'pixi.js';

import { TextureUtils } from '../../../../utils';

export class ExperienceData {
    private _sprite: Sprite | undefined;
    private _texture: Texture | undefined = undefined;
    private _amount: number = -1;
    private _alpha: number = 0;

    constructor(texture: Texture) {
        this._sprite = new Sprite(texture);
    }

    public renderBubble(amount: number): Texture | undefined {
        if (!this._sprite || this._amount === amount) return undefined;

        const container = new Container();

        container.addChild(this._sprite);

        // plain style options: a TextStyle instance would outlive the Text via its
        // 'update' listener (pixi 8.20 destroy does not detach it)
        const text = new Text({
            text: '+' + amount,
            style: {
                fontFamily: 'Arial',
                fontSize: 9,
                fill: 0xffffff,
                align: 'center',
            },
        });

        text.anchor.x = 0.5;

        text.x = this._sprite.width / 2;
        text.y = 19;

        container.addChild(text);

        if (!this._texture) {
            this._texture = TextureUtils.generateTexture(container);
        } else {
            TextureUtils.writeToTexture(container, this._texture, true);
        }

        // keep the shared bubble sprite; the text + container are per-render scaffolding
        container.removeChild(this._sprite);
        container.destroy({ children: true });

        return this._texture;
    }

    public dispose(): void {
        // the sprite wraps a shared collection texture: never destroy that texture
        this._sprite?.destroy();
        this._sprite = undefined;

        TextureUtils.destroyTexture(this._texture);
        this._texture = undefined;
    }

    public get amount(): number {
        return this._amount;
    }

    public set amount(amount: number) {
        this._amount = amount;
    }

    public get alpha(): number {
        return this._alpha;
    }

    public set alpha(alpha: number) {
        this._alpha = alpha;
    }
}
