import type { AvatarBodyPartType, AvatarFigurePartType, IAssetAvatarAnimation } from '@nitrodevco/nitro-api';
import { Point } from 'pixi.js';

import { AnimationActionPart } from './AnimationActionPart';

export class AnimationAction {
    public static DEFAULT_OFFSET: Point = new Point(0, 0);

    private _id: string;
    private _actionParts: Map<AvatarFigurePartType, AnimationActionPart> = new Map();
    // frame id -> direction -> body part -> offset
    private _bodyPartOffsets: Map<number, Map<number, Map<AvatarBodyPartType, Point>>> = new Map();
    private _frameCount: number = 0;
    // frame ids with repeats expanded, indexed by playback position
    private _frameIndexes: number[] = [];

    constructor(data: IAssetAvatarAnimation) {
        this._id = data.id;

        if (data.parts) for (const part of data.parts) {
            if (!part) continue;

            const newPart = new AnimationActionPart(part);

            this._actionParts.set(part.setType, newPart);

            this._frameCount = Math.max(this._frameCount, newPart.frames.length);
        }

        if (data.offsets?.frames) for (const frame of data.offsets.frames) {
            if (!frame) continue;

            this._frameCount = Math.max(this._frameCount, frame.id);

            const directions = new Map<number, Map<AvatarBodyPartType, Point>>();

            this._bodyPartOffsets.set(frame.id, directions);

            if (frame.directions) for (const direction of frame.directions) {
                if (!direction) continue;

                const offsets = new Map<AvatarBodyPartType, Point>();

                directions.set(direction.id, offsets);

                if (direction.bodyParts) for (const part of direction.bodyParts) {
                    if (!part) continue;

                    offsets.set(part.id, new Point(part.dx ?? 0, part.dy ?? 0));
                }
            }

            this._frameIndexes.push(frame.id);

            if (frame.repeats !== undefined) {
                let repeats = frame.repeats ?? 0;

                if (repeats > 1) while (--repeats > 0) this._frameIndexes.push(frame.id);
            }
        }
    }

    public getPart(type: AvatarFigurePartType): AnimationActionPart | undefined {
        return this._actionParts.get(type);
    }

    public getFrameBodyPartOffset(direction: number, frame: number, bodyPartId: AvatarBodyPartType): Point {
        // actions without offset frames terminate here (legacy indexed with NaN, same outcome)
        if (!this._frameIndexes.length) return AnimationAction.DEFAULT_OFFSET;

        const frameNumber = this._frameIndexes[(frame % this._frameIndexes.length)];

        return this._bodyPartOffsets.get(frameNumber)?.get(direction)?.get(bodyPartId) ?? AnimationAction.DEFAULT_OFFSET;
    }

    public get id(): string {
        return this._id;
    }

    public get parts(): Map<string, AnimationActionPart> {
        return this._actionParts;
    }

    public get frameCount(): number {
        return this._frameCount;
    }
}
