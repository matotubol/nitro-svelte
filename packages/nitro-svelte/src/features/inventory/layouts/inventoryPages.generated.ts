// Generated from inventory.xml and tabContext3.xml by importInventory.ts.
export const inventoryPages = {
    "top": {
        "x": 0,
        "y": 0,
        "width": 478,
        "height": 301,
        "tag": "container",
        "style": 3,
        "vertical": "stretch"
    },
    "content": {
        "x": 5,
        "y": 35,
        "width": 468,
        "height": 261,
        "tag": "container",
        "style": 4,
        "vertical": "stretch"
    },
    "tabSelector": {
        "x": 8,
        "y": 0,
        "width": 48,
        "height": 32
    },
    "tabContent": {
        "x": 0,
        "y": 30,
        "width": 64,
        "height": 32
    },
    "tabContextHeight": 64,
    "tabs": [
        {
            "id": "furni",
            "caption": "inventory.furni",
            "label": {
                "x": 0,
                "y": 0,
                "width": 107,
                "height": 34,
                "tag": "label",
                "style": 3,
                "caption": "inventory.furni",
                "variables": {
                    "margin_left": "10",
                    "margin_top": "7",
                    "margin_right": "10",
                    "margin_bottom": "10"
                }
            }
        },
        {
            "id": "collectibles",
            "caption": "inventory.collectibles",
            "label": {
                "x": 0,
                "y": 0,
                "width": 87,
                "height": 34,
                "tag": "label",
                "style": 3,
                "caption": "inventory.collectibles",
                "variables": {
                    "margin_left": "10",
                    "margin_top": "7",
                    "margin_right": "10",
                    "margin_bottom": "10"
                }
            }
        },
        {
            "id": "rentables",
            "caption": "inventory.rentables",
            "label": {
                "x": 0,
                "y": 0,
                "width": 131,
                "height": 34,
                "tag": "label",
                "style": 3,
                "caption": "inventory.rentables",
                "variables": {
                    "margin_left": "10",
                    "margin_top": "7",
                    "margin_right": "10",
                    "margin_bottom": "10"
                }
            }
        },
        {
            "id": "pets",
            "caption": "inventory.furni.tab.pets",
            "label": {
                "x": 0,
                "y": 0,
                "width": 155,
                "height": 34,
                "tag": "label",
                "style": 3,
                "caption": "inventory.furni.tab.pets",
                "variables": {
                    "margin_left": "10",
                    "margin_top": "7",
                    "margin_right": "10",
                    "margin_bottom": "10"
                }
            }
        },
        {
            "id": "badges",
            "caption": "inventory.badges",
            "label": {
                "x": 0,
                "y": 0,
                "width": 64,
                "height": 34,
                "tag": "label",
                "style": 3,
                "caption": "inventory.badges",
                "variables": {
                    "margin_left": "10",
                    "margin_top": "7",
                    "margin_right": "10",
                    "margin_bottom": "10"
                }
            }
        },
        {
            "id": "bots",
            "caption": "inventory.bots",
            "label": {
                "x": 0,
                "y": 0,
                "width": 105,
                "height": 34,
                "tag": "label",
                "style": 3,
                "caption": "inventory.bots",
                "variables": {
                    "margin_left": "10",
                    "margin_top": "7",
                    "margin_right": "10",
                    "margin_bottom": "10"
                }
            }
        }
    ],
    "empty": {
        "x": 0,
        "y": 20,
        "width": 478,
        "height": 278,
        "tag": "container",
        "style": 3,
        "vertical": "stretch",
        "regions": {
            "image": {
                "x": 46,
                "y": 42,
                "width": 180,
                "height": 180,
                "tag": "static_bitmap",
                "style": 3,
                "variables": {
                    "asset_uri": "inventory_inventory_empty",
                    "pivot_point": "center",
                    "stretched_x": "false",
                    "stretched_y": "false"
                }
            },
            "itemlist_vertical2": {
                "x": 287,
                "y": 64,
                "width": 176,
                "height": 154,
                "tag": "itemlist_vertical",
                "style": 3,
                "variables": {
                    "spacing": "5"
                }
            },
            "itemlist_vertical2/inventory_empty_title": {
                "x": 0,
                "y": 0,
                "width": 176,
                "height": 17,
                "tag": "text",
                "style": 3,
                "caption": "inventory.empty.title",
                "text": {
                    "textStyle": "il_heading_2",
                    "autoSize": "left",
                    "spacing": 0,
                    "leading": 0,
                    "wrap": true,
                    "color": 14483456
                },
                "variables": {
                    "auto_size": "left",
                    "text_color": "0xdd0000",
                    "text_style": "il_heading_2",
                    "mouse_wheel_enabled": "false",
                    "word_wrap": "true",
                    "spacing": "0",
                    "leading": "0"
                }
            },
            "itemlist_vertical2/inventory_empty_description": {
                "x": 0,
                "y": 22,
                "width": 176,
                "height": 17,
                "tag": "text",
                "style": 3,
                "caption": "inventory.empty.desc",
                "text": {
                    "autoSize": "left",
                    "spacing": 0,
                    "leading": 0,
                    "multiline": true,
                    "wrap": true
                },
                "variables": {
                    "auto_size": "left",
                    "mouse_wheel_enabled": "false",
                    "multiline": "true",
                    "word_wrap": "true",
                    "spacing": "0",
                    "leading": "0"
                }
            },
            "open_catalog_btn": {
                "x": 241,
                "y": 225,
                "width": 149,
                "height": 51,
                "tag": "button",
                "style": 3,
                "vertical": "end",
                "caption": "inventory.open.catalog",
                "text": {
                    "textStyle": "button_shiny_regular"
                },
                "variables": {
                    "text_style": "button_shiny_regular"
                }
            }
        }
    },
    "loading": {
        "x": 6,
        "y": 27,
        "width": 264,
        "height": 268,
        "tag": "container",
        "style": 3,
        "vertical": "stretch",
        "regions": {
            "download_image": {
                "x": 0,
                "y": 0,
                "width": 264,
                "height": 268,
                "tag": "static_bitmap",
                "style": 3,
                "variables": {
                    "asset_uri": "inventory_download_icon",
                    "pivot_point": "center",
                    "stretched_x": "false",
                    "stretched_y": "false"
                }
            }
        }
    },
    "pets": {
        "x": 0,
        "y": 0,
        "width": 468,
        "height": 261,
        "tag": "container",
        "style": 3,
        "vertical": "stretch",
        "regions": {
            "options_container": {
                "x": 0,
                "y": 0,
                "width": 468,
                "height": 25,
                "tag": "border",
                "style": 3,
                "color": "#cacaca"
            },
            "options_container/border1": {
                "x": 4,
                "y": 3,
                "width": 139,
                "height": 20,
                "tag": "border",
                "style": 0
            },
            "options_container/border1/filter": {
                "x": 3,
                "y": 2,
                "width": 122,
                "height": 15,
                "tag": "input",
                "style": 3,
                "text": {
                    "spacing": 0,
                    "leading": 0
                },
                "variables": {
                    "mouse_wheel_enabled": "false",
                    "spacing": "0",
                    "leading": "0"
                }
            },
            "options_container/border1/clear_filter_button": {
                "x": 120,
                "y": 0,
                "width": 20,
                "height": 20,
                "tag": "region",
                "style": 3
            },
            "options_container/border1/clear_filter_button/static_bitmap1": {
                "x": 0,
                "y": 0,
                "width": 20,
                "height": 20,
                "tag": "static_bitmap",
                "style": 3,
                "variables": {
                    "asset_uri": "icons_close",
                    "pivot_point": "center",
                    "stretched_x": "false",
                    "stretched_y": "false"
                }
            },
            "options_container/filter.options": {
                "x": 150,
                "y": 2,
                "width": 119,
                "height": 21,
                "tag": "dropmenu",
                "style": 0
            },
            "grid": {
                "x": 0,
                "y": 27,
                "width": 274,
                "height": 231,
                "tag": "scrollable_itemgrid_vertical",
                "style": 3,
                "vertical": "stretch",
                "variables": {
                    "spacing": "2",
                    "scale_to_fit_items": "true"
                }
            },
            "preview_container": {
                "x": 280,
                "y": 0,
                "width": 190,
                "height": 261,
                "tag": "container",
                "style": 3,
                "vertical": "stretch"
            },
            "preview_container/preview_text": {
                "x": 0,
                "y": 32,
                "width": 66,
                "height": 19,
                "tag": "text",
                "style": 3,
                "caption": "PetName",
                "text": {
                    "textStyle": "u_headline_small",
                    "autoSize": "left",
                    "spacing": 0,
                    "leading": 0,
                    "sharpness": 0,
                    "thickness": 0
                },
                "variables": {
                    "auto_size": "left",
                    "text_style": "u_headline_small",
                    "mouse_wheel_enabled": "false",
                    "sharpness": "0",
                    "thickness": "0",
                    "spacing": "0",
                    "leading": "0"
                }
            },
            "preview_container/preview_image": {
                "x": 5,
                "y": 53,
                "width": 150,
                "height": 152,
                "tag": "bitmap",
                "style": 3
            },
            "preview_container/preview_description": {
                "x": 4,
                "y": 205,
                "width": 180,
                "height": 17,
                "tag": "text",
                "style": 3,
                "caption": "Lorem ipsumlkj lj",
                "text": {
                    "autoSize": "left",
                    "spacing": 0,
                    "leading": 0,
                    "multiline": true,
                    "wrap": true
                },
                "variables": {
                    "auto_size": "left",
                    "mouse_wheel_enabled": "false",
                    "multiline": "true",
                    "word_wrap": "true",
                    "spacing": "0",
                    "leading": "0"
                }
            },
            "preview_container/preview_info": {
                "x": 5,
                "y": 200,
                "width": 154,
                "height": 29,
                "tag": "text",
                "style": 3,
                "vertical": "stretch",
                "caption": "...",
                "text": {
                    "spacing": 0,
                    "leading": 0,
                    "wrap": true
                },
                "variables": {
                    "mouse_wheel_enabled": "false",
                    "word_wrap": "true",
                    "spacing": "0",
                    "leading": "0"
                }
            },
            "preview_container/place_button": {
                "x": 0,
                "y": 229,
                "width": 158,
                "height": 28,
                "tag": "button",
                "style": 3,
                "vertical": "end",
                "caption": "inventory.pets.placetoroom",
                "text": {
                    "textStyle": "button_shiny_regular"
                },
                "variables": {
                    "text_style": "button_shiny_regular"
                }
            },
            "filter.rarity": {
                "x": 274,
                "y": 2,
                "width": 119,
                "height": 21,
                "tag": "dropmenu",
                "style": 0
            }
        }
    },
    "bots": {
        "x": 0,
        "y": 0,
        "width": 468,
        "height": 261,
        "tag": "container",
        "style": 3,
        "vertical": "stretch",
        "regions": {
            "grid": {
                "x": 0,
                "y": 0,
                "width": 274,
                "height": 256,
                "tag": "scrollable_itemgrid_vertical",
                "style": 3,
                "vertical": "stretch",
                "variables": {
                    "spacing": "2",
                    "scale_to_fit_items": "true"
                }
            },
            "preview_container": {
                "x": 280,
                "y": 0,
                "width": 190,
                "height": 261,
                "tag": "container",
                "style": 3,
                "vertical": "stretch"
            },
            "preview_container/bot_name": {
                "x": 0,
                "y": 0,
                "width": 67,
                "height": 19,
                "tag": "text",
                "style": 3,
                "caption": "bot name",
                "text": {
                    "textStyle": "u_headline_small",
                    "autoSize": "left",
                    "spacing": 0,
                    "leading": 0,
                    "sharpness": 0,
                    "thickness": 0
                },
                "variables": {
                    "auto_size": "left",
                    "text_style": "u_headline_small",
                    "mouse_wheel_enabled": "false",
                    "sharpness": "0",
                    "thickness": "0",
                    "spacing": "0",
                    "leading": "0"
                }
            },
            "preview_container/preview_image": {
                "x": 43,
                "y": 24,
                "width": 100,
                "height": 150,
                "tag": "bitmap",
                "style": 3
            },
            "preview_container/bot_description": {
                "x": 0,
                "y": 174,
                "width": 190,
                "height": 45,
                "tag": "text",
                "style": 3,
                "text": {
                    "spacing": 0,
                    "leading": 0,
                    "multiline": true,
                    "wrap": true
                },
                "variables": {
                    "mouse_wheel_enabled": "false",
                    "multiline": "true",
                    "word_wrap": "true",
                    "spacing": "0",
                    "leading": "0"
                }
            },
            "preview_container/place_button": {
                "x": 10,
                "y": 225,
                "width": 158,
                "height": 28,
                "tag": "button",
                "style": 3,
                "vertical": "end",
                "caption": "inventory.bot.placetoroom",
                "text": {
                    "textStyle": "button_shiny_regular"
                },
                "variables": {
                    "text_style": "button_shiny_regular"
                }
            }
        }
    },
    "furniturePage": {
        "x": 0,
        "y": 0,
        "width": 8,
        "height": 14,
        "tag": "text",
        "style": 3,
        "caption": "0",
        "text": {
            "textStyle": "il_small",
            "autoSize": "left",
            "spacing": 0,
            "leading": 0
        },
        "variables": {
            "auto_size": "left",
            "text_style": "il_small",
            "mouse_wheel_enabled": "false",
            "spacing": "0",
            "leading": "0"
        }
    }
} as const;
