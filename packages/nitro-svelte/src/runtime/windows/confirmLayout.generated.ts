// Generated from windowConfirm.xml by scripts/layouts/importExtendedProfile.ts.
export const confirmLayout = {
    "width": 300,
    "height": 165,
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
        "_alert_description": {
            "x": 16,
            "y": 14,
            "width": 253,
            "height": 72,
            "absoluteX": 16,
            "absoluteY": 14,
            "tag": "text",
            "style": 100,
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
        "_alert_button_cancel": {
            "x": 20,
            "y": 102,
            "width": 100,
            "height": 17,
            "absoluteX": 20,
            "absoluteY": 102,
            "tag": "link",
            "style": 3,
            "variables": {
                "auto_size": "center",
                "mouse_wheel_enabled": "false",
                "underline": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 132097,
            "text": {
                "autoSize": "center",
                "spacing": 0,
                "leading": 0,
                "underline": true
            },
            "caption": "generic.cancel"
        },
        "_alert_button_ok": {
            "x": 196,
            "y": 98,
            "width": 50,
            "height": 28,
            "absoluteX": 196,
            "absoluteY": 98,
            "tag": "button_thick",
            "style": 3,
            "color": "#efefef",
            "params": 918545,
            "caption": "generic.ok"
        }
    }
} as const;
