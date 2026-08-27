import type { AvatarImageBodyPartContainer } from '../AvatarImageBodyPartContainer';
import type { AvatarImagePartContainer } from '../AvatarImagePartContainer';

// Frame-keyed body-part renders for one (action, direction) pair.
export class AvatarImageDirectionCache {
    private _partList: AvatarImagePartContainer[];
    private _images: Map<string, AvatarImageBodyPartContainer> = new Map();
    private _disposed = false;

    constructor(parts: AvatarImagePartContainer[]) {
        this._partList = parts;
    }

    public dispose(): void {
        if (this._disposed) return;

        this._disposed = true;

        for (const image of this._images.values()) image.dispose();

        this._images.clear();
    }

    public getImageContainer(frame: number): AvatarImageBodyPartContainer | undefined {
        return this._images.get(this.getCacheKey(frame));
    }

    public updateImageContainer(part: AvatarImageBodyPartContainer, frame: number): void {
        const name = this.getCacheKey(frame);

        this._images.get(name)?.dispose();
        this._images.set(name, part);
    }

    public getPartList(): AvatarImagePartContainer[] {
        return this._partList;
    }

    private getCacheKey(frame: number): string {
        let name = '';

        for (const part of this._partList) name = `${name}${part.getCacheableKey(frame)}/`;

        return name;
    }
}
