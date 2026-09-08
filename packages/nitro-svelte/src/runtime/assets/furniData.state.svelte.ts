import type {
    IFurnitureData,
    IFurnitureType,
    IProductData,
} from '@nitrodevco/nitro-api';
import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';

/*
 * Furniture + product catalog data. App-scoped, streamed in after the UI is
 * already up — anything that needs it gates on `isReady` (room entry,
 * catalog, inventory) rather than the whole app waiting at boot.
 */
export class FurniDataState {
    isReady = $state(false);
    productReady = $state(false);
    floorItems: Record<number, IFurnitureData> = $state.raw({});
    wallItems: Record<number, IFurnitureData> = $state.raw({});
    productData: Record<string, IProductData> = $state.raw({});

    getFloorItem(id: number): IFurnitureData | undefined {
        return this.floorItems[id];
    }

    getWallItem(id: number): IFurnitureData | undefined {
        return this.wallItems[id];
    }

    /** Keyed by an offer's localization id, and most offers have no entry at all. */
    getProductData(code: string): IProductData | undefined {
        return this.productData[code];
    }

    parseFloorItems(data: IFurnitureType[]): void {
        const floorItems: Record<number, IFurnitureData> = {};

        for (const furniture of data) {
            if (!furniture) continue;

            const colors: number[] = [];

            if (furniture.partcolors) {
                for (const color of furniture.partcolors.color) {
                    colors.push(parseInt(color.replace('#', ''), 16));
                }
            }

            const classSplit = furniture.classname.split('*');
            const className = classSplit[0];
            const colorIndex = classSplit.length > 1 ? parseInt(classSplit[1]) : 0;
            const hasColorIndex = classSplit.length > 1;

            floorItems[furniture.id] = {
                type: FurnitureTypeEnum.Floor,
                id: furniture.id,
                fullName: furniture.classname,
                className: className,
                category: furniture.category ?? '',
                localizedName: furniture.name ?? '',
                description: furniture.description ?? '',
                revision: furniture.revision,
                tileSizeX: furniture.xdim,
                tileSizeY: furniture.ydim,
                tileSizeZ: 0,
                colors: colors,
                hasIndexedColor: hasColorIndex,
                colorIndex: colorIndex,
                adUrl: furniture.adurl ?? '',
                purchaseOfferId: furniture.offerid,
                purchaseCouldBeUsedForBuyout: furniture.buyout,
                rentOfferId: furniture.rentofferid,
                rentCouldBeUsedForBuyout: furniture.rentbuyout,
                availableForBuildersClub: furniture.bc,
                customParams: furniture.customparams ?? '',
                specialType: furniture.specialtype,
                canStandOn: furniture.canstandon,
                canSitOn: furniture.cansiton,
                canLayOn: furniture.canlayon,
                excludeDynamic: furniture.excludeddynamic,
                furniLine: furniture.furniline ?? '',
                environment: furniture.environment ?? '',
                rare: furniture.rare,
                isExternalImage: !(className.indexOf('external_image') === -1),
            };
        }

        this.floorItems = floorItems;
    }

    parseWallItems(data: IFurnitureType[]): void {
        const wallItems = { ...this.wallItems };

        for (const furniture of data) {
            if (!furniture) continue;

            wallItems[furniture.id] = {
                type: FurnitureTypeEnum.Wall,
                id: furniture.id,
                fullName: furniture.classname,
                className: furniture.classname,
                category: furniture.category ?? '',
                localizedName: furniture.name ?? '',
                description: furniture.description ?? '',
                revision: furniture.revision,
                tileSizeX: 0,
                tileSizeY: 0,
                tileSizeZ: 0,
                colors: [],
                hasIndexedColor: false,
                colorIndex: 0,
                adUrl: furniture.adurl ?? '',
                purchaseOfferId: furniture.offerid,
                purchaseCouldBeUsedForBuyout: furniture.buyout,
                rentOfferId: furniture.rentofferid,
                rentCouldBeUsedForBuyout: furniture.rentbuyout,
                availableForBuildersClub: furniture.bc,
                customParams: '',
                specialType: furniture.specialtype,
                canStandOn: false,
                canSitOn: false,
                canLayOn: false,
                excludeDynamic: furniture.excludeddynamic,
                furniLine: furniture.furniline ?? '',
                environment: furniture.environment ?? '',
                rare: furniture.rare,
                isExternalImage: !(
                    furniture.classname.indexOf('external_image') === -1
                ),
            };
        }

        this.wallItems = wallItems;
    }

    parseProductData(data: IProductData[]): void {
        this.productData = Object.fromEntries(data.map(x => [x.code, x]));
    }
}

export const furniData = new FurniDataState();
