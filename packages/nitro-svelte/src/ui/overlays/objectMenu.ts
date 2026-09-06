interface MenuRectangle {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

export interface ObjectMenuLayout {
    readonly width: number;
    readonly margins: {
        readonly top: number;
        readonly right: number;
        readonly bottom: number;
        readonly left: number;
    };
    readonly header: MenuRectangle;
    readonly buttons: MenuRectangle;
    readonly row: MenuRectangle;
    readonly button: MenuRectangle;
    readonly label: MenuRectangle;
    readonly spacing: number;
    readonly minimize: MenuRectangle;
    readonly minimizeIcon: MenuRectangle;
}

export interface ObjectMenuItem {
    readonly id: string;
    readonly label: string;
    readonly enabled: boolean;
    readonly tone?: 'normal' | 'moderation';
    readonly appearance?: 'button' | 'link';
    readonly arrow?: MenuRectangle & { readonly style: number };
}
