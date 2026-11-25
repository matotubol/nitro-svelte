// Generated from scripts/layouts/sources/navigator.xml and navigatorRoomInfo.xml.
export const navigatorLayout = {
    "width": 578,
    "height": 628,
    "margins": {
        "left": 3,
        "top": 36,
        "right": 3,
        "bottom": 3
    },
    "content": {
        "width": 572,
        "height": 589
    },
    "frame": {
        "skin": 3,
        "tint": "#418db0",
        "minHeight": 500
    },
    "regions": {
        "background": {
            "x": -3,
            "y": -3,
            "width": 577,
            "height": 578,
            "skin": 3,
            "tint": "#eceae0"
        },
        "leftPane": {
            "x": 6,
            "y": 35,
            "width": 141,
            "height": 538
        },
        "rightPane": {
            "x": 159,
            "y": 25,
            "width": 410,
            "height": 548
        },
        "results": {
            "x": 1,
            "y": 45,
            "width": 407,
            "height": 423
        },
        "search": {
            "x": 0,
            "y": 3,
            "width": 408,
            "height": 36
        },
        "tabs": {
            "x": 115,
            "y": -1,
            "width": 450,
            "height": 30
        },
        "tabDivider": {
            "x": -2,
            "y": 28,
            "width": 585,
            "height": 1
        },
        "whiteBackground": {
            "x": -2,
            "y": -5,
            "width": 576,
            "height": 33,
            "color": "#ffffff"
        }
    },
    "tab": {
        "x": 0,
        "y": 0,
        "width": 88,
        "height": 32,
        "skin": 3
    },
    "links": {
        "toggle": {
            "x": 4,
            "y": 2,
            "width": 28,
            "height": 25,
            "image": {
                "x": 10,
                "y": 2,
                "width": 18,
                "height": 19,
                "src": "/assets/images/layouts/newnavigator_button_quicklink_add.png"
            }
        },
        "header": {
            "x": 6,
            "y": 0,
            "width": 141,
            "height": 27,
            "tint": "#fba800",
            "skin": 2
        },
        "headerImage": {
            "x": 3,
            "y": 3,
            "width": 18,
            "height": 18,
            "src": "/assets/images/layouts/newnavigator_button_quicklink_add.png"
        },
        "headerLabel": {
            "x": 20,
            "y": 2,
            "width": 149,
            "height": 17
        },
        "list": {
            "x": 5,
            "y": 25,
            "width": 136,
            "height": 509,
            "skin": 100
        },
        "removeImage": {
            "x": 3,
            "y": 3,
            "width": 10,
            "height": 10,
            "src": "/assets/images/layouts/newnavigator_icon_ql_remove.png"
        }
    },
    "search": {
        "filter": {
            "x": 4,
            "y": 10,
            "width": 116,
            "height": 24
        },
        "input": {
            "x": 133,
            "y": 10,
            "width": 235,
            "height": 24,
            "skin": 4
        },
        "refresh": {
            "x": 375,
            "y": 10,
            "width": 25,
            "height": 23,
            "skin": 5,
            "tint": "#7cc561"
        }
    },
    "results": {
        "skin": 3,
        "spacing": 5
    },
    "actions": {
        "create": {
            "x": 0,
            "y": 488,
            "width": 189,
            "height": 60,
            "skin": 4,
            "button": {
                "x": 2,
                "y": 2,
                "width": 185,
                "height": 56
            },
            "image": {
                "x": 0,
                "y": 0,
                "width": 186,
                "height": 59,
                "src": "/assets/images/layouts/newnavigator_create_room.png"
            },
            "label": {
                "x": 60,
                "y": 22,
                "width": 125,
                "height": 17
            }
        },
        "random": {
            "x": 205,
            "y": 488,
            "width": 189,
            "height": 60,
            "skin": 5,
            "button": {
                "x": 2,
                "y": 2,
                "width": 185,
                "height": 56
            },
            "image": {
                "x": 0,
                "y": 0,
                "width": 186,
                "height": 59,
                "src": "/assets/images/layouts/newnavigator_random_room.png"
            },
            "label": {
                "x": 60,
                "y": 22,
                "width": 125,
                "height": 17
            }
        },
        "promote": {
            "x": 205,
            "y": 488,
            "width": 189,
            "height": 60,
            "skin": 5,
            "button": {
                "x": 2,
                "y": 2,
                "width": 185,
                "height": 56
            },
            "image": {
                "x": 0,
                "y": 0,
                "width": 186,
                "height": 59,
                "src": "/assets/images/layouts/newnavigator_promote_room.png"
            },
            "label": {
                "x": 60,
                "y": 22,
                "width": 125,
                "height": 17
            }
        }
    },
    "roomInfo": {
        "width": 374,
        "height": 350
    }
} as const;
