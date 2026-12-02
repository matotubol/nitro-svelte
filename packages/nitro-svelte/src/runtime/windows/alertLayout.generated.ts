// Generated from friendBarAlert.xml by scripts/layouts/importExtendedProfile.ts.
export const alertLayout = {
    "width": 278,
    "height": 141,
    "variables": {
        "margin_left": "6",
        "margin_top": "25",
        "margin_right": "6",
        "margin_bottom": "7"
    },
    "style": 3,
    "color": "#418db0",
    "params": 32769,
    "regions": {
        "_alert_summary": {
            "x": 27,
            "y": 14,
            "width": 210,
            "height": 57,
            "absoluteX": 27,
            "absoluteY": 14,
            "tag": "text",
            "style": 0,
            "variables": {
                "auto_size": "left",
                "text_style": "u_regular",
                "mouse_wheel_enabled": "false",
                "multiline": "true",
                "word_wrap": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 8388624,
            "text": {
                "textStyle": "u_regular",
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "multiline": true,
                "wrap": true
            },
            "caption": "Alert"
        },
        "_alert_button_list": {
            "x": 26,
            "y": 81,
            "width": 215,
            "height": 24,
            "absoluteX": 26,
            "absoluteY": 81,
            "tag": "itemlist_horizontal",
            "style": 0,
            "variables": {
                "spacing": "32",
                "scale_to_fit_items": "true",
                "resize_on_item_update": "true"
            },
            "color": "#ffff33",
            "params": 787664,
            "caption": "Alert"
        },
        "_alert_button_list/_alert_button_cancel": {
            "x": 0,
            "y": 3,
            "width": 51,
            "height": 17,
            "absoluteX": 26,
            "absoluteY": 84,
            "tag": "link",
            "style": 0,
            "variables": {
                "auto_size": "center",
                "text_style": "u_regular",
                "mouse_wheel_enabled": "false",
                "underline": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 131073,
            "text": {
                "textStyle": "u_regular",
                "autoSize": "center",
                "spacing": 0,
                "leading": 0,
                "underline": true
            },
            "caption": "Cancel"
        },
        "_alert_button_list/_alert_button_custom": {
            "x": 83,
            "y": 0,
            "width": 50,
            "height": 24,
            "absoluteX": 109,
            "absoluteY": 81,
            "tag": "button",
            "style": 3,
            "params": 131089,
            "caption": "Alert"
        },
        "_alert_button_list/_alert_button_ok": {
            "x": 165,
            "y": 0,
            "width": 50,
            "height": 24,
            "absoluteX": 191,
            "absoluteY": 81,
            "tag": "button_thick",
            "style": 3,
            "params": 131089,
            "caption": "Ok"
        }
    }
} as const;
