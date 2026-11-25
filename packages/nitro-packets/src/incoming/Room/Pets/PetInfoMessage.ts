import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type PetInfoMessageType = {
    petId: number;
    name: string;
    level: number;
    maxLevel: number;
    experience: number;
    experienceRequiredToLevel: number;
    energy: number;
    maxEnergy: number;
    nutrition: number;
    maxNutrition: number;
    respect: number;
    ownerId: number;
    age: number;
    ownerName: string;
    breedId: number;
    hasFreeSaddle: boolean;
    isRiding: boolean;
    skillThresholds: number[];
    accessRights: number;
    canBreed: boolean;
    canHarvest: boolean;
    canRevive: boolean;
    rarityLevel: number;
    maxWellBeingSeconds: number;
    remainingWellBeingSeconds: number;
    remainingGrowingSeconds: number;
    hasBreedingPermission: boolean;
};

/** The 2026 client parser reads the skill list between the saddle flags and access rights. */
export class PetInfoMessage implements IIncomingPacket<PetInfoMessageType> {
    public parse(wrapper: IMessageDataWrapper): PetInfoMessageType {
        const pet = {
            petId: wrapper.readInt(),
            name: wrapper.readString(),
            level: wrapper.readInt(),
            maxLevel: wrapper.readInt(),
            experience: wrapper.readInt(),
            experienceRequiredToLevel: wrapper.readInt(),
            energy: wrapper.readInt(),
            maxEnergy: wrapper.readInt(),
            nutrition: wrapper.readInt(),
            maxNutrition: wrapper.readInt(),
            respect: wrapper.readInt(),
            ownerId: wrapper.readInt(),
            age: wrapper.readInt(),
            ownerName: wrapper.readString(),
            breedId: wrapper.readInt(),
            hasFreeSaddle: wrapper.readBoolean(),
            isRiding: wrapper.readBoolean(),
        };

        const count = wrapper.readInt();
        if (count < 0) throw new RangeError('Invalid pet skill threshold count');

        const skillThresholds: number[] = [];
        for (let index = 0; index < count; index++)
            skillThresholds.push(wrapper.readInt());
        skillThresholds.sort((left, right) => left - right);

        return {
            ...pet,
            skillThresholds,
            accessRights: wrapper.readInt(),
            canBreed: wrapper.readBoolean(),
            canHarvest: wrapper.readBoolean(),
            canRevive: wrapper.readBoolean(),
            rarityLevel: wrapper.readInt(),
            maxWellBeingSeconds: wrapper.readInt(),
            remainingWellBeingSeconds: wrapper.readInt(),
            remainingGrowingSeconds: wrapper.readInt(),
            hasBreedingPermission: wrapper.readBoolean(),
        };
    }
}
