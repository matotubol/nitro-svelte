// Generated from simpleAlert.xml by scripts/layouts/importExtendedProfile.ts.
export const simpleAlertLayout = {
    "width": 310,
    "height": 163,
    "variables": {
        "margin_left": "1",
        "margin_top": "30",
        "margin_right": "1",
        "margin_bottom": "1"
    },
    "style": 3,
    "color": "#418db0",
    "params": 163841,
    "regions": {
        "illustration": {
            "x": 10,
            "y": 8,
            "width": 1,
            "height": 1,
            "absoluteX": 10,
            "absoluteY": 8,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "stretched_x": "false",
                "stretched_y": "false",
                "fit_size_to_contents": "true"
            },
            "params": 16
        },
        "list": {
            "x": 10,
            "y": 8,
            "width": 290,
            "height": 118,
            "absoluteX": 10,
            "absoluteY": 8,
            "tag": "itemlist_vertical",
            "style": 100,
            "variables": {
                "spacing": "3"
            },
            "params": 8536080
        },
        "list/list_top": {
            "x": 0,
            "y": 0,
            "width": 290,
            "height": 43,
            "absoluteX": 10,
            "absoluteY": 8,
            "tag": "itemlist_vertical",
            "style": 100,
            "params": 147472
        },
        "list/list_top/subtitle": {
            "x": 0,
            "y": 0,
            "width": 54,
            "height": 19,
            "absoluteX": 10,
            "absoluteY": 8,
            "tag": "label",
            "style": 100,
            "variables": {
                "text_style": "il_heading_1",
                "text_color": "0xc30000"
            },
            "params": 16,
            "text": {
                "textStyle": "il_heading_1",
                "color": 12779520
            },
            "caption": "subtitle"
        },
        "list/list_top/message": {
            "x": 0,
            "y": 19,
            "width": 291,
            "height": 24,
            "absoluteX": 10,
            "absoluteY": 27,
            "tag": "formatted_text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "margin_bottom": "8",
                "mouse_wheel_enabled": "false",
                "multiline": "true",
                "word_wrap": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "multiline": true,
                "wrap": true
            },
            "caption": "message"
        },
        "list/list_bottom": {
            "x": 0,
            "y": 46,
            "width": 290,
            "height": 72,
            "absoluteX": 10,
            "absoluteY": 54,
            "tag": "itemlist_vertical",
            "style": 100,
            "variables": {
                "spacing": "5"
            },
            "params": 147472
        },
        "list/list_bottom/static_bitmap1": {
            "x": 0,
            "y": 0,
            "width": 1000,
            "height": 13,
            "absoluteX": 10,
            "absoluteY": 54,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "asset_uri": "illumina_horizontal_separator",
                "pivot_point": "bottom center",
                "stretched_y": "false"
            },
            "params": 16
        },
        "list/list_bottom/close_button": {
            "x": 82,
            "y": 18,
            "width": 126,
            "height": 28,
            "absoluteX": 92,
            "absoluteY": 72,
            "tag": "button_thick",
            "style": 3,
            "color": "#efefef",
            "params": 131281,
            "caption": "alert.close.button"
        },
        "list/list_bottom/link": {
            "x": 14,
            "y": 51,
            "width": 262,
            "height": 21,
            "absoluteX": 24,
            "absoluteY": 105,
            "tag": "link",
            "style": 100,
            "variables": {
                "auto_size": "center",
                "margin_bottom": "5",
                "mouse_wheel_enabled": "false",
                "multiline": "true",
                "word_wrap": "true",
                "underline": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 193,
            "text": {
                "autoSize": "center",
                "spacing": 0,
                "leading": 0,
                "underline": true,
                "multiline": true,
                "wrap": true
            },
            "caption": "link"
        }
    }
} as const;
