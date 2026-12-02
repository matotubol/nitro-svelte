// Generated from extendedProfile.xml by scripts/layouts/importExtendedProfile.ts.
export const profileLayout = {
    "width": 521,
    "height": 537,
    "variables": {
        "margin_left": "3",
        "margin_top": "36",
        "margin_right": "3",
        "margin_bottom": "3"
    },
    "style": 3,
    "color": "#418db0",
    "params": 33025,
    "regions": {
        "itemlist1": {
            "x": 6,
            "y": -1,
            "width": 500,
            "height": 495,
            "absoluteX": 6,
            "absoluteY": -1,
            "tag": "itemlist",
            "style": 3,
            "variables": {
                "spacing": "6"
            },
            "params": 16
        },
        "itemlist1/top": {
            "x": 0,
            "y": 0,
            "width": 500,
            "height": 207,
            "absoluteX": 6,
            "absoluteY": -1,
            "tag": "itemlist_horizontal",
            "style": 3,
            "variables": {
                "spacing": "8",
                "auto_arrange_items": "false"
            },
            "params": 16
        },
        "itemlist1/top/top_left": {
            "x": 0,
            "y": 16,
            "width": 257,
            "height": 192,
            "absoluteX": 6,
            "absoluteY": 15,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_left/avatar": {
            "x": 0,
            "y": 0,
            "width": 56,
            "height": 113,
            "absoluteX": 6,
            "absoluteY": 15,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_left/avatar/avatar_image": {
            "x": 10,
            "y": 0,
            "width": 34,
            "height": 84,
            "absoluteX": 16,
            "absoluteY": 15,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "avatar_image",
                "avatar_image:cropped": "true"
            },
            "params": 787536
        },
        "itemlist1/top/top_left/user_info": {
            "x": 56,
            "y": -4,
            "width": 200,
            "height": 118,
            "absoluteX": 62,
            "absoluteY": 11,
            "tag": "itemlist",
            "style": 100,
            "variables": {
                "auto_arrange_items": "false"
            },
            "params": 16
        },
        "itemlist1/top/top_left/user_info/user_name": {
            "x": 0,
            "y": 0,
            "width": 141,
            "height": 16,
            "absoluteX": 62,
            "absoluteY": 11,
            "tag": "formatted_text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.username"
        },
        "itemlist1/top/top_left/user_info/motto_txt": {
            "x": 0,
            "y": 16,
            "width": 200,
            "height": 30,
            "absoluteX": 62,
            "absoluteY": 27,
            "tag": "text",
            "style": 100,
            "variables": {
                "font_size": "11",
                "text_style": "u_italic",
                "mouse_wheel_enabled": "false",
                "multiline": "true",
                "word_wrap": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "textStyle": "u_italic",
                "size": 11,
                "spacing": 0,
                "leading": 0,
                "multiline": true,
                "wrap": true
            }
        },
        "itemlist1/top/top_left/user_info/user_created": {
            "x": 0,
            "y": 46,
            "width": 129,
            "height": 16,
            "absoluteX": 62,
            "absoluteY": 57,
            "tag": "formatted_text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.created"
        },
        "itemlist1/top/top_left/user_info/user_activity_points": {
            "x": 0,
            "y": 78,
            "width": 161,
            "height": 16,
            "absoluteX": 62,
            "absoluteY": 89,
            "tag": "formatted_text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "visible": false,
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.activitypoints"
        },
        "itemlist1/top/top_left/user_info/user_last_login": {
            "x": 0,
            "y": 62,
            "width": 137,
            "height": 16,
            "absoluteX": 62,
            "absoluteY": 73,
            "tag": "formatted_text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.last.login"
        },
        "itemlist1/top/top_left/user_info/container6": {
            "x": 0,
            "y": 94,
            "width": 200,
            "height": 1,
            "absoluteX": 62,
            "absoluteY": 105,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_left/user_info/status": {
            "x": 0,
            "y": 95,
            "width": 198,
            "height": 27,
            "absoluteX": 62,
            "absoluteY": 106,
            "tag": "itemlist_horizontal",
            "style": 100,
            "variables": {
                "spacing": "5",
                "auto_arrange_items": "false"
            },
            "params": 144
        },
        "itemlist1/top/top_left/user_info/status/online_offline_container": {
            "x": 0,
            "y": 0,
            "width": 40,
            "height": 23,
            "absoluteX": 62,
            "absoluteY": 106,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_left/user_info/status/online_offline_container/offline_icon": {
            "x": 0,
            "y": 3,
            "width": 40,
            "height": 18,
            "absoluteX": 62,
            "absoluteY": 109,
            "tag": "static_bitmap",
            "style": 0,
            "variables": {
                "asset_uri": "${image.library.url}guilds/offline_icon.png",
                "fit_size_to_contents": "true"
            },
            "params": 16
        },
        "itemlist1/top/top_left/user_info/status/online_offline_container/online_icon": {
            "x": 1,
            "y": 3,
            "width": 37,
            "height": 18,
            "absoluteX": 63,
            "absoluteY": 109,
            "tag": "static_bitmap",
            "style": 0,
            "variables": {
                "asset_uri": "${image.library.url}guilds/online_icon.png",
                "fit_size_to_contents": "true"
            },
            "params": 16
        },
        "itemlist1/top/top_left/user_info/status/online_offline_container/hidden_icon": {
            "x": 0,
            "y": 3,
            "width": 40,
            "height": 18,
            "absoluteX": 62,
            "absoluteY": 109,
            "tag": "static_bitmap",
            "style": 0,
            "variables": {
                "asset_uri": "${image.library.url}guilds/hidden_icon.png",
                "fit_size_to_contents": "true"
            },
            "visible": false,
            "params": 16
        },
        "itemlist1/top/top_left/user_info/status/friendstatus": {
            "x": 45,
            "y": 0,
            "width": 140,
            "height": 23,
            "absoluteX": 107,
            "absoluteY": 106,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_left/user_info/status/friendstatus/ok_icon": {
            "x": 0,
            "y": 5,
            "width": 16,
            "height": 16,
            "absoluteX": 107,
            "absoluteY": 111,
            "tag": "icon",
            "style": 8,
            "visible": false,
            "color": "#3ce600",
            "params": 16
        },
        "itemlist1/top/top_left/user_info/status/friendstatus/status_txt": {
            "x": 16,
            "y": 4,
            "width": 132,
            "height": 17,
            "absoluteX": 123,
            "absoluteY": 110,
            "tag": "text",
            "style": 0,
            "variables": {
                "auto_size": "left",
                "text_style": "u_bold",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "visible": false,
            "color": "#000000",
            "params": 16,
            "text": {
                "textStyle": "u_bold",
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.friend"
        },
        "itemlist1/top/top_left/user_info/status/friendstatus/friend_request_sent_txt": {
            "x": 0,
            "y": 4,
            "width": 189,
            "height": 17,
            "absoluteX": 107,
            "absoluteY": 110,
            "tag": "text",
            "style": 0,
            "variables": {
                "auto_size": "left",
                "text_style": "u_regular",
                "mouse_wheel_enabled": "false",
                "italic": "true",
                "spacing": "0",
                "leading": "0"
            },
            "color": "#000000",
            "params": 16,
            "text": {
                "textStyle": "u_regular",
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "italic": true
            },
            "caption": "extendedprofile.friendrequestsent"
        },
        "itemlist1/top/top_left/user_info/status/friendstatus/addasfriend_button": {
            "x": 12,
            "y": 0,
            "width": 105,
            "height": 23,
            "absoluteX": 119,
            "absoluteY": 106,
            "tag": "button",
            "style": 3,
            "variables": {
                "text_style": "button_shiny_regular"
            },
            "visible": false,
            "params": 131089,
            "text": {
                "textStyle": "button_shiny_regular"
            },
            "caption": "extendedprofile.addasafriend"
        },
        "itemlist1/top/top_left/change_own_attributes": {
            "x": 0,
            "y": 117,
            "width": 257,
            "height": 15,
            "absoluteX": 6,
            "absoluteY": 132,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_left/change_own_attributes/change_looks": {
            "x": 0,
            "y": 0,
            "width": 160,
            "height": 16,
            "absoluteX": 6,
            "absoluteY": 132,
            "tag": "link",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "text_style": "il_link_regular",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 1,
            "text": {
                "textStyle": "il_link_regular",
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extended.profile.change.looks"
        },
        "itemlist1/top/top_left/change_own_attributes/change_badges": {
            "x": 85,
            "y": 0,
            "width": 169,
            "height": 16,
            "absoluteX": 91,
            "absoluteY": 132,
            "tag": "link",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "text_style": "il_link_regular",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 262209,
            "text": {
                "textStyle": "il_link_regular",
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extended.profile.change.badges"
        },
        "itemlist1/top/top_left/badges": {
            "x": 1,
            "y": 136,
            "width": 256,
            "height": 55,
            "absoluteX": 7,
            "absoluteY": 151,
            "tag": "border",
            "style": 2,
            "color": "#afafaf",
            "params": 16
        },
        "itemlist1/top/top_left/badges/badge_0": {
            "x": 7,
            "y": 6,
            "width": 42,
            "height": 42,
            "absoluteX": 14,
            "absoluteY": 157,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "itemlist1/top/top_left/badges/badge_1": {
            "x": 57,
            "y": 6,
            "width": 42,
            "height": 42,
            "absoluteX": 64,
            "absoluteY": 157,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "itemlist1/top/top_left/badges/badge_2": {
            "x": 107,
            "y": 6,
            "width": 42,
            "height": 42,
            "absoluteX": 114,
            "absoluteY": 157,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "itemlist1/top/top_left/badges/badge_3": {
            "x": 157,
            "y": 6,
            "width": 42,
            "height": 42,
            "absoluteX": 164,
            "absoluteY": 157,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "itemlist1/top/top_left/badges/badge_4": {
            "x": 207,
            "y": 6,
            "width": 42,
            "height": 42,
            "absoluteX": 214,
            "absoluteY": 157,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "badge_image",
                "badge_image:pivot_point": "center",
                "badge_image:stretched_x": "false",
                "badge_image:stretched_y": "false"
            },
            "params": 1
        },
        "itemlist1/top/spacer": {
            "x": 265,
            "y": 12,
            "width": 1,
            "height": 192,
            "absoluteX": 271,
            "absoluteY": 11,
            "tag": "container",
            "style": 8,
            "color": "#afafaf",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "itemlist1/top/top_right": {
            "x": 274,
            "y": 13,
            "width": 226,
            "height": 192,
            "absoluteX": 280,
            "absoluteY": 12,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_right/friend_count": {
            "x": 0,
            "y": 5,
            "width": 161,
            "height": 16,
            "absoluteX": 280,
            "absoluteY": 17,
            "tag": "formatted_text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.friends.count"
        },
        "itemlist1/top/top_right/rel_status_label_txt": {
            "x": 0,
            "y": 24,
            "width": 150,
            "height": 17,
            "absoluteX": 280,
            "absoluteY": 36,
            "tag": "formatted_text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "text_style": "u_bold",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "textStyle": "u_bold",
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.relstatus"
        },
        "itemlist1/top/top_right/relationships": {
            "x": 0,
            "y": 39,
            "width": 227,
            "height": 156,
            "absoluteX": 280,
            "absoluteY": 51,
            "tag": "itemlist",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_heart": {
            "x": 0,
            "y": 0,
            "width": 227,
            "height": 47,
            "absoluteX": 280,
            "absoluteY": 51,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_heart/static_bitmap1": {
            "x": 3,
            "y": 15,
            "width": 16,
            "height": 14,
            "absoluteX": 283,
            "absoluteY": 66,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "asset_uri": "relationship_status_heart"
            },
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_heart/border2": {
            "x": 23,
            "y": 11,
            "width": 202,
            "height": 22,
            "absoluteX": 303,
            "absoluteY": 62,
            "tag": "border",
            "style": 2,
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_heart/border2/heart_friend_name_link_region": {
            "x": 7,
            "y": 3,
            "width": 160,
            "height": 16,
            "absoluteX": 310,
            "absoluteY": 65,
            "tag": "region",
            "style": 100,
            "params": 17,
            "caption": "extended.profile.relationship.add.friends"
        },
        "itemlist1/top/top_right/relationships/relationship_heart/border2/heart_friend_name_link_region/heart_friend_name_link_text": {
            "x": 0,
            "y": 0,
            "width": 151,
            "height": 16,
            "absoluteX": 310,
            "absoluteY": 65,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "bold": "true",
                "underline": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "bold": true,
                "underline": true
            },
            "caption": "extendedprofile.add.friends"
        },
        "itemlist1/top/top_right/relationships/relationship_heart/heart_head": {
            "x": 191,
            "y": 2,
            "width": 33,
            "height": 34,
            "absoluteX": 471,
            "absoluteY": 53,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "avatar_image",
                "avatar_image:only_head": "true",
                "avatar_image:cropped": "true",
                "avatar_image:direction": "southwest"
            },
            "params": 1049616
        },
        "itemlist1/top/top_right/relationships/relationship_heart/heart_txt": {
            "x": 31,
            "y": 33,
            "width": 210,
            "height": 16,
            "absoluteX": 311,
            "absoluteY": 84,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "text_color": "0x7f7f7f",
                "mouse_wheel_enabled": "false",
                "italic": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "italic": true,
                "color": 8355711
            },
            "caption": "extendedprofile.no.friends.in.this.category"
        },
        "itemlist1/top/top_right/relationships/relationship_smile": {
            "x": 0,
            "y": 47,
            "width": 227,
            "height": 47,
            "absoluteX": 280,
            "absoluteY": 98,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_smile/static_bitmap1": {
            "x": 3,
            "y": 15,
            "width": 16,
            "height": 14,
            "absoluteX": 283,
            "absoluteY": 113,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "asset_uri": "relationship_status_smile"
            },
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_smile/border2": {
            "x": 23,
            "y": 11,
            "width": 202,
            "height": 22,
            "absoluteX": 303,
            "absoluteY": 109,
            "tag": "border",
            "style": 2,
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_smile/border2/smile_friend_name_link_region": {
            "x": 7,
            "y": 3,
            "width": 160,
            "height": 16,
            "absoluteX": 310,
            "absoluteY": 112,
            "tag": "region",
            "style": 100,
            "params": 17,
            "caption": "extended.profile.relationship.add.friends"
        },
        "itemlist1/top/top_right/relationships/relationship_smile/border2/smile_friend_name_link_region/smile_friend_name_link_text": {
            "x": 0,
            "y": 0,
            "width": 151,
            "height": 16,
            "absoluteX": 310,
            "absoluteY": 112,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "bold": "true",
                "underline": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "bold": true,
                "underline": true
            },
            "caption": "extendedprofile.add.friends"
        },
        "itemlist1/top/top_right/relationships/relationship_smile/smile_head": {
            "x": 191,
            "y": 2,
            "width": 33,
            "height": 34,
            "absoluteX": 471,
            "absoluteY": 100,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "avatar_image",
                "avatar_image:only_head": "true",
                "avatar_image:cropped": "true",
                "avatar_image:direction": "southwest"
            },
            "params": 1049616
        },
        "itemlist1/top/top_right/relationships/relationship_smile/smile_txt": {
            "x": 31,
            "y": 33,
            "width": 210,
            "height": 16,
            "absoluteX": 311,
            "absoluteY": 131,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "text_color": "0x7f7f7f",
                "mouse_wheel_enabled": "false",
                "italic": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "italic": true,
                "color": 8355711
            },
            "caption": "extendedprofile.no.friends.in.this.category"
        },
        "itemlist1/top/top_right/relationships/relationship_bobba": {
            "x": 0,
            "y": 94,
            "width": 227,
            "height": 47,
            "absoluteX": 280,
            "absoluteY": 145,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_bobba/static_bitmap1": {
            "x": 3,
            "y": 15,
            "width": 16,
            "height": 14,
            "absoluteX": 283,
            "absoluteY": 160,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "asset_uri": "relationship_status_bobba"
            },
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_bobba/border2": {
            "x": 23,
            "y": 11,
            "width": 202,
            "height": 22,
            "absoluteX": 303,
            "absoluteY": 156,
            "tag": "border",
            "style": 2,
            "params": 16
        },
        "itemlist1/top/top_right/relationships/relationship_bobba/border2/bobba_friend_name_link_region": {
            "x": 7,
            "y": 3,
            "width": 160,
            "height": 16,
            "absoluteX": 310,
            "absoluteY": 159,
            "tag": "region",
            "style": 100,
            "params": 17,
            "caption": "extended.profile.relationship.add.friends"
        },
        "itemlist1/top/top_right/relationships/relationship_bobba/border2/bobba_friend_name_link_region/bobba_friend_name_link_text": {
            "x": 0,
            "y": 0,
            "width": 151,
            "height": 16,
            "absoluteX": 310,
            "absoluteY": 159,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "bold": "true",
                "underline": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "bold": true,
                "underline": true
            },
            "caption": "extendedprofile.add.friends"
        },
        "itemlist1/top/top_right/relationships/relationship_bobba/bobba_head": {
            "x": 191,
            "y": 2,
            "width": 33,
            "height": 34,
            "absoluteX": 471,
            "absoluteY": 147,
            "tag": "widget",
            "style": 100,
            "variables": {
                "widget_type": "avatar_image",
                "avatar_image:only_head": "true",
                "avatar_image:cropped": "true",
                "avatar_image:direction": "southwest"
            },
            "params": 1049616
        },
        "itemlist1/top/top_right/relationships/relationship_bobba/bobba_txt": {
            "x": 31,
            "y": 33,
            "width": 210,
            "height": 16,
            "absoluteX": 311,
            "absoluteY": 178,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "text_color": "0x7f7f7f",
                "mouse_wheel_enabled": "false",
                "italic": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "italic": true,
                "color": 8355711
            },
            "caption": "extendedprofile.no.friends.in.this.category"
        },
        "itemlist1/spacer": {
            "x": 0,
            "y": 213,
            "width": 512,
            "height": 1,
            "absoluteX": 6,
            "absoluteY": 212,
            "tag": "container",
            "style": 8,
            "color": "#afafaf",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "itemlist1/middle": {
            "x": 0,
            "y": 220,
            "width": 500,
            "height": 27,
            "absoluteX": 6,
            "absoluteY": 219,
            "tag": "itemlist_horizontal",
            "style": 100,
            "params": 16
        },
        "itemlist1/middle/spacer": {
            "x": 0,
            "y": -6,
            "width": 1,
            "height": 39,
            "absoluteX": 6,
            "absoluteY": 213,
            "tag": "container",
            "style": 3,
            "color": "#afafaf",
            "opacity": 1,
            "params": 0,
            "background": true
        },
        "itemlist1/middle/rooms_button": {
            "x": 1,
            "y": 0,
            "width": 166,
            "height": 30,
            "absoluteX": 7,
            "absoluteY": 219,
            "tag": "region",
            "style": 100,
            "params": 16401
        },
        "itemlist1/middle/rooms_button/itemlist_horizontal1": {
            "x": 2,
            "y": 0,
            "width": 162,
            "height": 30,
            "absoluteX": 9,
            "absoluteY": 219,
            "tag": "itemlist_horizontal",
            "style": 3,
            "variables": {
                "spacing": "6",
                "resize_on_item_update": "true"
            },
            "params": 786448
        },
        "itemlist1/middle/rooms_button/itemlist_horizontal1/static_bitmap1": {
            "x": 0,
            "y": 0,
            "width": 32,
            "height": 28,
            "absoluteX": 9,
            "absoluteY": 219,
            "tag": "static_bitmap",
            "style": 100,
            "variables": {
                "asset_uri": "extended_profile_rooms",
                "pivot_point": "center",
                "stretched_x": "false",
                "stretched_y": "false"
            },
            "params": 16
        },
        "itemlist1/middle/rooms_button/itemlist_horizontal1/rooms_link_text": {
            "x": 38,
            "y": 5,
            "width": 124,
            "height": 16,
            "absoluteX": 47,
            "absoluteY": 224,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "text_style": "il_link_strong",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "textStyle": "il_link_strong",
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.rooms"
        },
        "itemlist1/middle/rooms_button/spacer": {
            "x": 165,
            "y": -6,
            "width": 1,
            "height": 39,
            "absoluteX": 172,
            "absoluteY": 213,
            "tag": "container",
            "style": 3,
            "color": "#afafaf",
            "opacity": 1,
            "params": 0,
            "background": true
        },
        "itemlist1/middle/badgeCountRegion": {
            "x": 167,
            "y": 0,
            "width": 166,
            "height": 32,
            "absoluteX": 173,
            "absoluteY": 219,
            "tag": "region",
            "style": 3,
            "params": 17
        },
        "itemlist1/middle/badgeCountRegion/itemlist_horizontal1": {
            "x": 17,
            "y": 0,
            "width": 127,
            "height": 30,
            "absoluteX": 190,
            "absoluteY": 219,
            "tag": "itemlist_horizontal",
            "style": 3,
            "variables": {
                "spacing": "6",
                "resize_on_item_update": "true"
            },
            "params": 786448
        },
        "itemlist1/middle/badgeCountRegion/itemlist_horizontal1/static_bitmap1": {
            "x": 0,
            "y": 0,
            "width": 25,
            "height": 25,
            "absoluteX": 190,
            "absoluteY": 219,
            "tag": "static_bitmap",
            "style": 3,
            "variables": {
                "asset_uri": "badge_rarity_badges_emblem",
                "pivot_point": "center",
                "stretched_x": "false",
                "stretched_y": "false",
                "fit_size_to_contents": "true"
            },
            "params": 16
        },
        "itemlist1/middle/badgeCountRegion/itemlist_horizontal1/badgeCountLabel": {
            "x": 31,
            "y": 5,
            "width": 42,
            "height": 16,
            "absoluteX": 221,
            "absoluteY": 224,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "font_size": "11",
                "text_style": "u_regular",
                "mouse_wheel_enabled": "false",
                "bold": "true",
                "underline": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "textStyle": "u_regular",
                "autoSize": "left",
                "size": 11,
                "spacing": 0,
                "leading": 0,
                "bold": true,
                "underline": true
            },
            "caption": "inventory.badges"
        },
        "itemlist1/middle/badgeCountRegion/itemlist_horizontal1/itemlist_horizontal3": {
            "x": 79,
            "y": 0,
            "width": 48,
            "height": 30,
            "absoluteX": 269,
            "absoluteY": 219,
            "tag": "itemlist_horizontal",
            "style": 3,
            "variables": {
                "spacing": "2",
                "resize_on_item_update": "true"
            },
            "params": 16
        },
        "itemlist1/middle/badgeCountRegion/itemlist_horizontal1/itemlist_horizontal3/badgeCount": {
            "x": 0,
            "y": 5,
            "width": 10,
            "height": 16,
            "absoluteX": 269,
            "absoluteY": 224,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "font_size": "11",
                "text_style": "u_regular",
                "mouse_wheel_enabled": "false",
                "bold": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "textStyle": "u_regular",
                "autoSize": "left",
                "size": 11,
                "spacing": 0,
                "leading": 0,
                "bold": true
            },
            "caption": "0"
        },
        "itemlist1/middle/badgeCountRegion/itemlist_horizontal1/itemlist_horizontal3/badgeRank": {
            "x": 12,
            "y": 5,
            "width": 36,
            "height": 16,
            "absoluteX": 281,
            "absoluteY": 224,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "font_size": "11",
                "text_style": "u_regular",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "textStyle": "u_regular",
                "autoSize": "left",
                "size": 11,
                "spacing": 0,
                "leading": 0
            },
            "caption": "(#123)"
        },
        "itemlist1/middle/badgeCountRegion/spacer": {
            "x": 165,
            "y": -6,
            "width": 1,
            "height": 39,
            "absoluteX": 338,
            "absoluteY": 213,
            "tag": "container",
            "style": 3,
            "color": "#afafaf",
            "opacity": 1,
            "params": 0,
            "background": true
        },
        "itemlist1/middle/levelRegion": {
            "x": 333,
            "y": 0,
            "width": 167,
            "height": 30,
            "absoluteX": 339,
            "absoluteY": 219,
            "tag": "region",
            "style": 3,
            "params": 17
        },
        "itemlist1/middle/levelRegion/itemlist_horizontal1": {
            "x": 19,
            "y": 0,
            "width": 123,
            "height": 30,
            "absoluteX": 358,
            "absoluteY": 219,
            "tag": "itemlist_horizontal",
            "style": 3,
            "variables": {
                "spacing": "6",
                "resize_on_item_update": "true"
            },
            "params": 786448
        },
        "itemlist1/middle/levelRegion/itemlist_horizontal1/static_bitmap1": {
            "x": 0,
            "y": 0,
            "width": 29,
            "height": 28,
            "absoluteX": 358,
            "absoluteY": 219,
            "tag": "static_bitmap",
            "style": 3,
            "variables": {
                "asset_uri": "extended_profile_icon_level",
                "pivot_point": "center",
                "stretched_x": "false",
                "stretched_y": "false"
            },
            "params": 16
        },
        "itemlist1/middle/levelRegion/itemlist_horizontal1/levelLabel": {
            "x": 35,
            "y": 5,
            "width": 72,
            "height": 16,
            "absoluteX": 393,
            "absoluteY": 224,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "font_size": "11",
                "text_style": "u_regular",
                "mouse_wheel_enabled": "false",
                "bold": "true",
                "underline": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "textStyle": "u_regular",
                "autoSize": "left",
                "size": 11,
                "spacing": 0,
                "leading": 0,
                "bold": true,
                "underline": true
            },
            "caption": "generic.level"
        },
        "itemlist1/middle/levelRegion/itemlist_horizontal1/levelValue": {
            "x": 113,
            "y": 5,
            "width": 10,
            "height": 16,
            "absoluteX": 471,
            "absoluteY": 224,
            "tag": "text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "font_size": "11",
                "text_style": "u_regular",
                "mouse_wheel_enabled": "false",
                "bold": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "textStyle": "u_regular",
                "autoSize": "left",
                "size": 11,
                "spacing": 0,
                "leading": 0,
                "bold": true
            },
            "caption": "0"
        },
        "itemlist1/middle/levelRegion/spacer": {
            "x": 166,
            "y": -6,
            "width": 1,
            "height": 39,
            "absoluteX": 505,
            "absoluteY": 213,
            "tag": "container",
            "style": 3,
            "color": "#afafaf",
            "opacity": 1,
            "params": 0,
            "background": true
        },
        "itemlist1/spacer_4": {
            "x": 0,
            "y": 253,
            "width": 512,
            "height": 1,
            "absoluteX": 6,
            "absoluteY": 252,
            "tag": "container",
            "style": 8,
            "color": "#afafaf",
            "opacity": 1,
            "params": 16,
            "background": true
        },
        "itemlist1/bottom_container": {
            "x": 0,
            "y": 260,
            "width": 500,
            "height": 236,
            "absoluteX": 6,
            "absoluteY": 259,
            "tag": "container",
            "style": 3,
            "params": 16
        },
        "itemlist1/bottom_container/bottom": {
            "x": 0,
            "y": 0,
            "width": 500,
            "height": 236,
            "absoluteX": 6,
            "absoluteY": 259,
            "tag": "itemlist_horizontal",
            "style": 100,
            "variables": {
                "spacing": "6"
            },
            "params": 16
        },
        "itemlist1/bottom_container/bottom/all_groups": {
            "x": 0,
            "y": 5,
            "width": 83,
            "height": 227,
            "absoluteX": 6,
            "absoluteY": 264,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/bottom_container/bottom/all_groups/total_group_count": {
            "x": 0,
            "y": 0,
            "width": 159,
            "height": 16,
            "absoluteX": 6,
            "absoluteY": 264,
            "tag": "formatted_text",
            "style": 100,
            "variables": {
                "auto_size": "left",
                "mouse_wheel_enabled": "false",
                "spacing": "0",
                "leading": "0"
            },
            "params": 16,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0
            },
            "caption": "extendedprofile.groups.count"
        },
        "itemlist1/bottom_container/bottom/all_groups/groups_list": {
            "x": 3,
            "y": 27,
            "width": 74,
            "height": 195,
            "absoluteX": 9,
            "absoluteY": 291,
            "tag": "scrollable_itemlist_vertical",
            "style": 100,
            "params": 16
        },
        "itemlist1/bottom_container/bottom/group_details": {
            "x": 89,
            "y": 5,
            "width": 410,
            "height": 224,
            "absoluteX": 95,
            "absoluteY": 264,
            "tag": "border",
            "style": 2,
            "color": "#afafaf",
            "params": 16
        },
        "itemlist1/bottom_container/bottom/group_details/group_cont": {
            "x": 33,
            "y": 5,
            "width": 343,
            "height": 214,
            "absoluteX": 128,
            "absoluteY": 269,
            "tag": "container",
            "style": 100,
            "params": 16
        },
        "itemlist1/bottom_container/full_profile_hidden": {
            "x": 0,
            "y": 5,
            "width": 498,
            "height": 226,
            "absoluteX": 6,
            "absoluteY": 264,
            "tag": "border",
            "style": 3,
            "color": "#cccccc",
            "params": 0
        },
        "itemlist1/bottom_container/full_profile_hidden/text1": {
            "x": 131,
            "y": 104,
            "width": 215,
            "height": 17,
            "absoluteX": 137,
            "absoluteY": 368,
            "tag": "text",
            "style": 3,
            "variables": {
                "auto_size": "left",
                "text_color": "0x555555",
                "mouse_wheel_enabled": "false",
                "bold": "true",
                "spacing": "0",
                "leading": "0"
            },
            "params": 786448,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "bold": true,
                "color": 5592405
            },
            "caption": "profile.full_profile_hidden"
        },
        "block_button": {
            "x": 481,
            "y": 4,
            "width": 24,
            "height": 24,
            "absoluteX": 481,
            "absoluteY": 4,
            "tag": "container_button",
            "style": 7,
            "params": 1
        },
        "block_button/static_bitmap1": {
            "x": 4,
            "y": 4,
            "width": 16,
            "height": 16,
            "absoluteX": 485,
            "absoluteY": 8,
            "tag": "static_bitmap",
            "style": 3,
            "variables": {
                "asset_uri": "extended_profile_block_icon",
                "stretched_x": "false",
                "stretched_y": "false",
                "etching_color": "0x48000000",
                "fit_size_to_contents": "true"
            },
            "params": 16
        },
        "blocked_container": {
            "x": -2,
            "y": -3,
            "width": 519,
            "height": 503,
            "absoluteX": -2,
            "absoluteY": -3,
            "tag": "container",
            "style": 3,
            "visible": false,
            "params": 9
        },
        "blocked_container/blocked_bg": {
            "x": 0,
            "y": 0,
            "width": 519,
            "height": 497,
            "absoluteX": -2,
            "absoluteY": -3,
            "tag": "background",
            "style": 3,
            "color": "#898985",
            "opacity": 0.8,
            "params": 24,
            "background": true
        },
        "blocked_container/blocked_bg_2": {
            "x": 1,
            "y": 497,
            "width": 517,
            "height": 2,
            "absoluteX": -1,
            "absoluteY": 494,
            "tag": "background",
            "style": 3,
            "color": "#898985",
            "opacity": 0.8,
            "params": 24,
            "background": true
        },
        "blocked_container/blocked_bg_3": {
            "x": 2,
            "y": 499,
            "width": 515,
            "height": 1,
            "absoluteX": 0,
            "absoluteY": 496,
            "tag": "background",
            "style": 3,
            "color": "#898985",
            "opacity": 0.8,
            "params": 24,
            "background": true
        },
        "blocked_container/blocked_bg_4": {
            "x": 3,
            "y": 500,
            "width": 513,
            "height": 1,
            "absoluteX": 1,
            "absoluteY": 497,
            "tag": "background",
            "style": 3,
            "color": "#898985",
            "opacity": 0.8,
            "params": 24,
            "background": true
        },
        "blocked_container/blocked_bg_5": {
            "x": 5,
            "y": 501,
            "width": 509,
            "height": 1,
            "absoluteX": 3,
            "absoluteY": 498,
            "tag": "background",
            "style": 3,
            "color": "#898985",
            "opacity": 0.8,
            "params": 24,
            "background": true
        },
        "blocked_container/border6": {
            "x": 44,
            "y": 195,
            "width": 250,
            "height": 100,
            "absoluteX": 42,
            "absoluteY": 192,
            "tag": "border",
            "style": 2,
            "color": "#e9e9e1",
            "params": 3145744
        },
        "blocked_container/border6/blocked_html": {
            "x": 13,
            "y": 14,
            "width": 218,
            "height": 71,
            "absoluteX": 55,
            "absoluteY": 206,
            "tag": "html",
            "style": 3,
            "variables": {
                "auto_size": "left",
                "multiline": "true",
                "word_wrap": "true",
                "spacing": "0",
                "leading": "0",
                "editable": "false",
                "selectable": "false"
            },
            "params": 8388609,
            "text": {
                "autoSize": "left",
                "spacing": 0,
                "leading": 0,
                "multiline": true,
                "wrap": true
            },
            "caption": "extendedprofile.blocked"
        },
        "blocked_container/frank_stop": {
            "x": 312,
            "y": 146,
            "width": 148,
            "height": 192,
            "absoluteX": 310,
            "absoluteY": 143,
            "tag": "static_bitmap",
            "style": 3,
            "variables": {
                "asset_uri": "extended_profile_frank_stop",
                "stretched_x": "false",
                "stretched_y": "false",
                "zoom_x": "2",
                "zoom_y": "2",
                "fit_size_to_contents": "true"
            },
            "params": 16
        }
    },
    "relationships": [
        {
            "name": "heart",
            "row": "itemlist1/top/top_right/relationships/relationship_heart",
            "icon": "itemlist1/top/top_right/relationships/relationship_heart/static_bitmap1",
            "border": "itemlist1/top/top_right/relationships/relationship_heart/border2",
            "link": "itemlist1/top/top_right/relationships/relationship_heart/border2/heart_friend_name_link_region",
            "text": "itemlist1/top/top_right/relationships/relationship_heart/border2/heart_friend_name_link_region/heart_friend_name_link_text",
            "head": "itemlist1/top/top_right/relationships/relationship_heart/heart_head",
            "summary": "itemlist1/top/top_right/relationships/relationship_heart/heart_txt"
        },
        {
            "name": "smile",
            "row": "itemlist1/top/top_right/relationships/relationship_smile",
            "icon": "itemlist1/top/top_right/relationships/relationship_smile/static_bitmap1",
            "border": "itemlist1/top/top_right/relationships/relationship_smile/border2",
            "link": "itemlist1/top/top_right/relationships/relationship_smile/border2/smile_friend_name_link_region",
            "text": "itemlist1/top/top_right/relationships/relationship_smile/border2/smile_friend_name_link_region/smile_friend_name_link_text",
            "head": "itemlist1/top/top_right/relationships/relationship_smile/smile_head",
            "summary": "itemlist1/top/top_right/relationships/relationship_smile/smile_txt"
        },
        {
            "name": "bobba",
            "row": "itemlist1/top/top_right/relationships/relationship_bobba",
            "icon": "itemlist1/top/top_right/relationships/relationship_bobba/static_bitmap1",
            "border": "itemlist1/top/top_right/relationships/relationship_bobba/border2",
            "link": "itemlist1/top/top_right/relationships/relationship_bobba/border2/bobba_friend_name_link_region",
            "text": "itemlist1/top/top_right/relationships/relationship_bobba/border2/bobba_friend_name_link_region/bobba_friend_name_link_text",
            "head": "itemlist1/top/top_right/relationships/relationship_bobba/bobba_head",
            "summary": "itemlist1/top/top_right/relationships/relationship_bobba/bobba_txt"
        }
    ]
} as const;
