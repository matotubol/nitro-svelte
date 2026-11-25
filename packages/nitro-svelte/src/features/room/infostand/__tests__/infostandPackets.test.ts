import { describe, expect, it } from 'vitest';
import { BinaryReader, BinaryWriter, EvaWireDataWrapper } from '@nitrodevco/nitro-api';
import {
    GetRelationshipStatusInfoComposer,
    GetPetInfoComposer,
    PetInfoMessage,
    RelationshipStatusInfoEventMessage,
    IncomingHeader,
} from '@nitrodevco/nitro-packets';
describe('relationship protocol', () => {
    it('requests the selected player by web ID', () => {
        expect(new GetRelationshipStatusInfoComposer({ userId: 51 }).compose()).toEqual(
            [51],
        );
    });
    it('decodes the server serializer field order and multiple relationships', () => {
        const writer = new BinaryWriter();
        writer.writeInt(51);
        writer.writeInt(2);
        for (const type of [1, 3]) {
            writer.writeInt(type);
            writer.writeInt(4);
            writer.writeInt(99);
            writer.writeString('Alice', true);
            writer.writeString('hd-180-1', true);
        }
        const data = new RelationshipStatusInfoEventMessage().parse(
            new EvaWireDataWrapper(
                IncomingHeader.RelationshipStatusInfoMessage,
                new BinaryReader(writer.getBuffer()),
            ),
        );
        expect(data).toEqual({
            userId: 51,
            entries: [1, 3].map(type => ({
                type,
                count: 4,
                userId: 99,
                name: 'Alice',
                figure: 'hd-180-1',
            })),
        });
    });
});

describe('pet info protocol', () => {
    it('requests the pet by web ID and decodes the complete stats in the reference order', () => {
        expect(new GetPetInfoComposer({ petId: 73 }).compose()).toEqual([73]);

        const writer = new BinaryWriter();
        writer.writeInt(73);
        writer.writeString('Pixel', true);
        for (const value of [4, 20, 120, 300, 90, 150, 45, 100, 8, 51, 12])
            writer.writeInt(value);
        writer.writeString('Alice', true);
        writer.writeInt(3);
        writer.writeByte(1);
        writer.writeByte(0);
        for (const value of [2, 10, 5, 1]) writer.writeInt(value);
        for (const value of [1, 0, 1]) writer.writeByte(value);
        for (const value of [2, 600, 450, 30]) writer.writeInt(value);
        writer.writeByte(1);

        const wrapper = new EvaWireDataWrapper(
            IncomingHeader.PetInfoMessage,
            new BinaryReader(writer.getBuffer()),
        );
        expect(new PetInfoMessage().parse(wrapper)).toEqual({
            petId: 73,
            name: 'Pixel',
            level: 4,
            maxLevel: 20,
            experience: 120,
            experienceRequiredToLevel: 300,
            energy: 90,
            maxEnergy: 150,
            nutrition: 45,
            maxNutrition: 100,
            respect: 8,
            ownerId: 51,
            age: 12,
            ownerName: 'Alice',
            breedId: 3,
            hasFreeSaddle: true,
            isRiding: false,
            skillThresholds: [5, 10],
            accessRights: 1,
            canBreed: true,
            canHarvest: false,
            canRevive: true,
            rarityLevel: 2,
            maxWellBeingSeconds: 600,
            remainingWellBeingSeconds: 450,
            remainingGrowingSeconds: 30,
            hasBreedingPermission: true,
        });
        expect(wrapper.bytesAvailable).toBe(false);
    });
});
