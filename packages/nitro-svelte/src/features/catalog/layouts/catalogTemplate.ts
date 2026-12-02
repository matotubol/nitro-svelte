import type { LayoutRegion } from '#base/ui/layout/layout';
import type { FlashLabelStyleName } from '#base/theme/skins/flashLabelStyles';

export const pageWidgets = [
    'builderSubscriptionWidget',
    'specialInfoWidget',
    'productViewWidget',
    'itemGridWidget',
    'purchaseWidget',
    'userBadgeSelectorWidget',
    'petPreviewWidget',
    'petsWidget',
    'songDiskProductViewWidget',
    'trophyWidget',
    'colourGridWidget',
    'textInputWidget',
    'featuredItemsWidget',
    'redeemItemCodeWidget',
    'bundleGridScrollWidget',
    'simplePriceWidget',
    'guildSelectorWidget',
    'guildForumSelectorWidget',
    'guildBadgeViewWidget',
    'warningWidget',
    'recolorableFurnitureWidget',
] as const;

export type PageWidget = (typeof pageWidgets)[number];
export type CatalogPart = LayoutRegion &
    (
        | { kind: 'widget'; name: PageWidget }
        | {
              kind: 'control';
              name: string;
              caption: string;
              textStyle: FlashLabelStyleName;
          }
        | {
              kind: 'field';
              name: string;
              control: 'input' | 'textarea' | 'select';
              label: string;
              limit?: number;
          }
        | { kind: 'panel'; color: string }
        | {
              kind: 'text';
              name: string;
              textField?: {
                  autoSize: boolean;
                  wordWrap: boolean;
                  format: {
                      sharpness?: number;
                      thickness?: number;
                      letterSpacing?: number;
                  };
              };
              caption?: string;
              style?: FlashLabelStyleName;
              color?: string;
              size?: number;
              center?: boolean;
          }
        | { kind: 'image'; name: string; asset?: string; link?: string }
    );

export type CatalogTemplate = {
    width: number;
    height: number;
    parts: readonly CatalogPart[];
};
