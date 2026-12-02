// Generated from infostandPlayer.xml by scripts/layouts/importExtendedProfile.ts.
export const playerLayout = {
    "width": 1036,
    "height": 400,
    "variables": {
        "spacing": "10"
    },
    "style": 0,
    "params": 16,
    "regions": {
        "info_border": {
            "x": 0,
            "y": 0,
            "width": 190,
            "height": 357,
            "absoluteX": 0,
            "absoluteY": 0,
            "tag": "border",
            "style": 1,
            "params": 17
        },
        "info_border/home_icon": {
            "x": 8,
            "y": 11,
            "width": 16,
            "height": 15,
            "absoluteX": 8,
            "absoluteY": 11,
            "tag": "bitmap",
            "style": 0,
            "params": 17
        },
        "info_border/closebutton2": {
            "x": 168,
            "y": 6,
            "width": 18,
            "height": 16,
            "absoluteX": 168,
            "absoluteY": 6,
            "tag": "closebutton",
            "style": 1,
            "params": 17,
            "background": true
        },
        "info_border/sticker_croco": {
            "x": 2,
            "y": 64,
            "width": 92,
            "height": 63,
            "absoluteX": 2,
            "absoluteY": 64,
            "tag": "static_bitmap",
            "style": 3,
            "variables": {
                "asset_uri": "sticker_croco",
                "stretched_x": "false",
                "stretched_y": "false"
            },
            "params": 0
        },
        "info_border/infostand_element_list": {
            "x": 10,
            "y": 10,
            "width": 170,
            "height": 277,
            "absoluteX": 10,
            "absoluteY": 10,
            "tag": "itemlist_vertical",
            "style": 0,
            "variables": {
                "spacing": "3",
                "scale_to_fit_items": "true",
                "resize_on_item_update": "true"
            },
            "params": 16,
            "background": true
        },
        "info_border/infostand_element_list/profile_link": {
            "x": 18,
            "y": 0,
            "width": 135,
            "height": 12,
            "absoluteX": 28,
            "absoluteY": 10,
            "tag": "region",
            "style": 0,
            "variables": {
                "tool_tip_caption": "${infostand.profile.link.tooltip}",
                "tool_tip_delay": "100"
            },
            "params": 17
        },
        "info_border/infostand_element_list/profile_link/name_text": {
            "x": 0,
            "y": 0,
            "width": 4,
            "height": 4,
            "absoluteX": 28,
            "absoluteY": 10,
            "tag": "text",
            "style": 0,
            "variables": {
                "antialias_type": "advanced",
                "auto_size": "left",
                "font_face": "Volter Bold",
                "text_color": "0xffffff",
                "mouse_wheel_enabled": "false",
                "sharpness": "0",
                "thickness": "0",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "color": "#3d3d3d",
            "params": 146,
            "background": true,
            "text": {
                "face": "Volter Bold",
                "autoSize": "left",
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "kerning": false,
                "color": 16777215
            }
        },
        "info_border/infostand_element_list/images_spacer": {
            "x": 0,
            "y": 15,
            "width": 170,
            "height": 1,
            "absoluteX": 10,
            "absoluteY": 25,
            "tag": "container",
            "style": 0,
            "color": "#333333",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "info_border/infostand_element_list/image_and_badges_container": {
            "x": -16,
            "y": 19,
            "width": 193,
            "height": 132,
            "absoluteX": -6,
            "absoluteY": 29,
            "tag": "container",
            "style": 0,
            "color": "#6d6d6d",
            "params": 16,
            "background": true
        },
        "info_border/infostand_element_list/image_and_badges_container/grey_bg": {
            "x": 16,
            "y": 0,
            "width": 67,
            "height": 130,
            "absoluteX": 10,
            "absoluteY": 29,
            "tag": "border",
            "style": 0,
            "color": "#666666",
            "params": 16
        },
        "info_border/infostand_element_list/image_and_badges_container/avatar_image_profile_link": {
            "x": 17,
            "y": 2,
            "width": 66,
            "height": 127,
            "absoluteX": 11,
            "absoluteY": 31,
            "tag": "region",
            "style": 0,
            "variables": {
                "tool_tip_caption": "${infostand.profile.link.tooltip}",
                "tool_tip_delay": "100"
            },
            "params": 17
        },
        "info_border/infostand_element_list/image_and_badges_container/avatar_image_profile_link/avatar_image": {
            "x": 16,
            "y": 21,
            "width": 34,
            "height": 84,
            "absoluteX": 27,
            "absoluteY": 52,
            "tag": "widget",
            "style": 0,
            "variables": {
                "widget_type": "avatar_image",
                "avatar_image:cropped": "true",
                "avatar_image:direction": "southwest"
            },
            "visible": false,
            "params": 3282
        },
        "info_border/infostand_element_list/image_and_badges_container/badge_0": {
            "x": 88,
            "y": 1,
            "width": 42,
            "height": 42,
            "absoluteX": 82,
            "absoluteY": 30,
            "tag": "widget",
            "style": 0,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "info_border/infostand_element_list/image_and_badges_container/badge_group": {
            "x": 131,
            "y": 1,
            "width": 42,
            "height": 42,
            "absoluteX": 125,
            "absoluteY": 30,
            "tag": "widget",
            "style": 0,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:type": "group",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 17
        },
        "info_border/infostand_element_list/image_and_badges_container/badge_1": {
            "x": 88,
            "y": 44,
            "width": 42,
            "height": 42,
            "absoluteX": 82,
            "absoluteY": 73,
            "tag": "widget",
            "style": 0,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "info_border/infostand_element_list/image_and_badges_container/badge_2": {
            "x": 131,
            "y": 44,
            "width": 42,
            "height": 42,
            "absoluteX": 125,
            "absoluteY": 73,
            "tag": "widget",
            "style": 0,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "info_border/infostand_element_list/image_and_badges_container/badge_3": {
            "x": 88,
            "y": 87,
            "width": 42,
            "height": 42,
            "absoluteX": 82,
            "absoluteY": 116,
            "tag": "widget",
            "style": 0,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "info_border/infostand_element_list/image_and_badges_container/badge_4": {
            "x": 131,
            "y": 87,
            "width": 42,
            "height": 42,
            "absoluteX": 125,
            "absoluteY": 116,
            "tag": "widget",
            "style": 0,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "info_border/infostand_element_list/motto_spacer": {
            "x": 0,
            "y": 154,
            "width": 170,
            "height": 1,
            "absoluteX": 10,
            "absoluteY": 164,
            "tag": "container",
            "style": 0,
            "color": "#333333",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "info_border/infostand_element_list/motto_container": {
            "x": 0,
            "y": 158,
            "width": 170,
            "height": 57,
            "absoluteX": 10,
            "absoluteY": 168,
            "tag": "border",
            "style": 0,
            "color": "#666666",
            "params": 17
        },
        "info_border/infostand_element_list/motto_container/changemotto.image": {
            "x": 3,
            "y": 19,
            "width": 17,
            "height": 18,
            "absoluteX": 13,
            "absoluteY": 187,
            "tag": "static_bitmap",
            "style": 0,
            "variables": {
                "asset_uri": "common_small_pen"
            },
            "params": 3088
        },
        "info_border/infostand_element_list/motto_container/motto_text": {
            "x": 20,
            "y": 2,
            "width": 140,
            "height": 53,
            "absoluteX": 30,
            "absoluteY": 170,
            "tag": "input",
            "style": 0,
            "variables": {
                "always_show_selection": "true",
                "antialias_type": "advanced",
                "text_color": "0xffffff",
                "margin_top": "6",
                "mouse_wheel_enabled": "false",
                "max_chars": "38",
                "sharpness": "0",
                "thickness": "0",
                "word_wrap": "true",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 1,
            "text": {
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "maxChars": 38,
                "kerning": false,
                "wrap": true,
                "color": 16777215
            }
        },
        "info_border/infostand_element_list/badges_rank_spacer": {
            "x": 0,
            "y": 218,
            "width": 170,
            "height": 1,
            "absoluteX": 10,
            "absoluteY": 228,
            "tag": "container",
            "style": 0,
            "visible": false,
            "color": "#333333",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "info_border/infostand_element_list/badges_rank_region": {
            "x": 0,
            "y": 158,
            "width": 170,
            "height": 15,
            "absoluteX": 10,
            "absoluteY": 168,
            "tag": "region",
            "style": 3,
            "visible": false,
            "params": 17
        },
        "info_border/infostand_element_list/badges_rank_region/badges_rank_text": {
            "x": 0,
            "y": 0,
            "width": 170,
            "height": 15,
            "absoluteX": 10,
            "absoluteY": 168,
            "tag": "text",
            "style": 0,
            "variables": {
                "antialias_type": "advanced",
                "font_face": "Volter Bold",
                "text_color": "0xffffff",
                "mouse_wheel_enabled": "false",
                "sharpness": "0",
                "thickness": "0",
                "word_wrap": "true",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "face": "Volter Bold",
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "kerning": false,
                "wrap": true,
                "color": 16777215
            },
            "caption": "infostand.text.badges_rank"
        },
        "info_border/infostand_element_list/score_spacer": {
            "x": 0,
            "y": 218,
            "width": 170,
            "height": 1,
            "absoluteX": 10,
            "absoluteY": 228,
            "tag": "container",
            "style": 0,
            "visible": false,
            "color": "#333333",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "info_border/infostand_element_list/score_text": {
            "x": 0,
            "y": 222,
            "width": 170,
            "height": 15,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "text",
            "style": 0,
            "variables": {
                "antialias_type": "advanced",
                "font_face": "Volter Bold",
                "text_color": "0xffffff",
                "mouse_wheel_enabled": "false",
                "sharpness": "0",
                "thickness": "0",
                "word_wrap": "true",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "visible": false,
            "params": 16,
            "text": {
                "face": "Volter Bold",
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "kerning": false,
                "wrap": true,
                "color": 16777215
            },
            "caption": "infostand.text.achievement_score"
        },
        "info_border/infostand_element_list/score_value": {
            "x": 0,
            "y": 240,
            "width": 170,
            "height": 15,
            "absoluteX": 10,
            "absoluteY": 250,
            "tag": "text",
            "style": 0,
            "variables": {
                "antialias_type": "advanced",
                "font_face": "Volter Bold",
                "text_color": "0xffffff",
                "mouse_wheel_enabled": "false",
                "sharpness": "0",
                "thickness": "0",
                "word_wrap": "true",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "visible": false,
            "params": 16,
            "text": {
                "face": "Volter Bold",
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "kerning": false,
                "wrap": true,
                "color": 16777215
            }
        },
        "info_border/infostand_element_list/handitem_spacer": {
            "x": 0,
            "y": 218,
            "width": 170,
            "height": 1,
            "absoluteX": 10,
            "absoluteY": 228,
            "tag": "container",
            "style": 0,
            "visible": false,
            "color": "#333333",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "info_border/infostand_element_list/handitem_txt": {
            "x": 0,
            "y": 222,
            "width": 170,
            "height": 17,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "text",
            "style": 0,
            "variables": {
                "antialias_type": "advanced",
                "text_color": "0xffffff",
                "mouse_wheel_enabled": "false",
                "sharpness": "0",
                "thickness": "0",
                "word_wrap": "true",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "visible": false,
            "params": 16,
            "text": {
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "kerning": false,
                "wrap": true,
                "color": 16777215
            },
            "caption": "infostand.text.handitem"
        },
        "info_border/infostand_element_list/generic_spacer": {
            "x": 0,
            "y": 218,
            "width": 170,
            "height": 1,
            "absoluteX": 10,
            "absoluteY": 228,
            "tag": "container",
            "style": 0,
            "color": "#333333",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "info_border/infostand_element_list/relationship_status_container": {
            "x": 0,
            "y": 222,
            "width": 170,
            "height": 55,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "itemlist_vertical",
            "style": 0,
            "variables": {
                "spacing": "3",
                "scale_to_fit_items": "true"
            },
            "params": 16
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_heart": {
            "x": 0,
            "y": 0,
            "width": 172,
            "height": 16,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "itemlist_horizontal",
            "style": 100,
            "variables": {
                "scale_to_fit_items": "true"
            },
            "visible": false,
            "params": 16
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_heart/static_bitmap1": {
            "x": 0,
            "y": 0,
            "width": 17,
            "height": 14,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "asset_uri": "relationship_status_heart",
                "stretched_x": "false",
                "stretched_y": "false"
            },
            "params": 16
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_heart/heart_randomusername": {
            "x": 17,
            "y": 0,
            "width": 48,
            "height": 13,
            "absoluteX": 27,
            "absoluteY": 232,
            "tag": "link",
            "style": 100,
            "variables": {
                "antialias_type": "advanced",
                "auto_size": "left",
                "text_color": "0xffffff",
                "text_style": "bold",
                "mouse_wheel_enabled": "false",
                "sharpness": "0",
                "thickness": "0",
                "underline": "true",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 1,
            "text": {
                "textStyle": "bold",
                "autoSize": "left",
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "underline": true,
                "kerning": false,
                "color": 16777215
            },
            "caption": "user PH"
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_heart/heart_others": {
            "x": 65,
            "y": 0,
            "width": 170,
            "height": 13,
            "absoluteX": 75,
            "absoluteY": 232,
            "tag": "label",
            "style": 100,
            "variables": {
                "text_style": "regular",
                "text_color": "0xffffff"
            },
            "params": 16,
            "text": {
                "textStyle": "regular",
                "color": 16777215
            },
            "caption": "infostand.relstatus.heart.others"
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_smile": {
            "x": 0,
            "y": 0,
            "width": 172,
            "height": 16,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "itemlist_horizontal",
            "style": 100,
            "variables": {
                "scale_to_fit_items": "true"
            },
            "visible": false,
            "params": 16
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_smile/static_bitmap1": {
            "x": 0,
            "y": 0,
            "width": 17,
            "height": 14,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "asset_uri": "relationship_status_smile",
                "stretched_x": "false",
                "stretched_y": "false"
            },
            "params": 16
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_smile/smile_randomusername": {
            "x": 17,
            "y": 0,
            "width": 48,
            "height": 13,
            "absoluteX": 27,
            "absoluteY": 232,
            "tag": "link",
            "style": 100,
            "variables": {
                "antialias_type": "advanced",
                "auto_size": "left",
                "text_color": "0xffffff",
                "text_style": "bold",
                "mouse_wheel_enabled": "false",
                "sharpness": "0",
                "thickness": "0",
                "underline": "true",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 1,
            "text": {
                "textStyle": "bold",
                "autoSize": "left",
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "underline": true,
                "kerning": false,
                "color": 16777215
            },
            "caption": "user PH"
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_smile/smile_others": {
            "x": 65,
            "y": 0,
            "width": 166,
            "height": 13,
            "absoluteX": 75,
            "absoluteY": 232,
            "tag": "label",
            "style": 100,
            "variables": {
                "text_style": "regular",
                "text_color": "0xffffff"
            },
            "params": 16,
            "text": {
                "textStyle": "regular",
                "color": 16777215
            },
            "caption": "infostand.relstatus.smile.others"
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_bobba": {
            "x": 0,
            "y": 0,
            "width": 172,
            "height": 16,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "itemlist_horizontal",
            "style": 100,
            "variables": {
                "scale_to_fit_items": "true"
            },
            "visible": false,
            "params": 16
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_bobba/static_bitmap1": {
            "x": 0,
            "y": 0,
            "width": 17,
            "height": 14,
            "absoluteX": 10,
            "absoluteY": 232,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "asset_uri": "relationship_status_bobba",
                "stretched_x": "false",
                "stretched_y": "false"
            },
            "params": 16
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_bobba/bobba_randomusername": {
            "x": 17,
            "y": 0,
            "width": 48,
            "height": 13,
            "absoluteX": 27,
            "absoluteY": 232,
            "tag": "link",
            "style": 100,
            "variables": {
                "antialias_type": "advanced",
                "auto_size": "left",
                "text_color": "0xffffff",
                "text_style": "bold",
                "mouse_wheel_enabled": "false",
                "sharpness": "0",
                "thickness": "0",
                "underline": "true",
                "kerning": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 1,
            "text": {
                "textStyle": "bold",
                "autoSize": "left",
                "antiAliasType": "advanced",
                "spacing": 0,
                "leading": 0,
                "sharpness": 0,
                "thickness": 0,
                "underline": true,
                "kerning": false,
                "color": 16777215
            },
            "caption": "user PH"
        },
        "info_border/infostand_element_list/relationship_status_container/relationship_bobba/bobba_others": {
            "x": 65,
            "y": 0,
            "width": 172,
            "height": 13,
            "absoluteX": 75,
            "absoluteY": 232,
            "tag": "label",
            "style": 100,
            "variables": {
                "text_style": "regular",
                "text_color": "0xffffff"
            },
            "params": 16,
            "text": {
                "textStyle": "regular",
                "color": 16777215
            },
            "caption": "infostand.relstatus.bobba.others"
        }
    },
    "relationships": [
        {
            "name": "heart",
            "row": "info_border/infostand_element_list/relationship_status_container/relationship_heart",
            "icon": "info_border/infostand_element_list/relationship_status_container/relationship_heart/static_bitmap1",
            "link": "info_border/infostand_element_list/relationship_status_container/relationship_heart/heart_randomusername",
            "others": "info_border/infostand_element_list/relationship_status_container/relationship_heart/heart_others"
        },
        {
            "name": "smile",
            "row": "info_border/infostand_element_list/relationship_status_container/relationship_smile",
            "icon": "info_border/infostand_element_list/relationship_status_container/relationship_smile/static_bitmap1",
            "link": "info_border/infostand_element_list/relationship_status_container/relationship_smile/smile_randomusername",
            "others": "info_border/infostand_element_list/relationship_status_container/relationship_smile/smile_others"
        },
        {
            "name": "bobba",
            "row": "info_border/infostand_element_list/relationship_status_container/relationship_bobba",
            "icon": "info_border/infostand_element_list/relationship_status_container/relationship_bobba/static_bitmap1",
            "link": "info_border/infostand_element_list/relationship_status_container/relationship_bobba/bobba_randomusername",
            "others": "info_border/infostand_element_list/relationship_status_container/relationship_bobba/bobba_others"
        }
    ]
} as const;
