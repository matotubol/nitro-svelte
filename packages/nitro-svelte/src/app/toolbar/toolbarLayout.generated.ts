// Generated from the bottom toolbar and friend bar XML by importToolbar.ts.
export const barLayout = {
    "height": 46,
    "itemsX": 19,
    "spacing": 8,
    "divider": {
        "x": 636,
        "y": 1,
        "width": 1,
        "height": 40
    },
    "background": {
        "height": 54,
        "color": "#686661",
        "style": 9
    },
    "leftArrow": {
        "x": 0,
        "y": -1,
        "width": 15,
        "height": 45
    },
    "leftExpand": {
        "x": 0,
        "y": -1,
        "width": 15,
        "height": 46
    },
    "leftArrowBitmap": {
        "x": 1,
        "y": 0,
        "width": 13,
        "height": 45
    },
    "leftArrowFrame": {
        "x": -6,
        "y": 0,
        "width": 20,
        "height": 43
    },
    "friendHeight": 48,
    "friendTools": {
        "x": 1,
        "y": 2,
        "width": 150,
        "height": 46
    },
    "friendList": {
        "x": 173,
        "y": 6,
        "width": 75,
        "height": 38
    },
    "friendSpacing": 3,
    "friendDivider": {
        "x": 15,
        "y": 3,
        "width": 1,
        "height": 40
    },
    "friendCollapse": {
        "x": 282,
        "y": 2,
        "width": 15,
        "height": 46
    },
    "friendExpand": {
        "x": 135,
        "y": 0,
        "width": 15,
        "height": 46
    },
    "friendArrowFrame": {
        "x": 0,
        "y": 1,
        "width": 20,
        "height": 43
    }
} as const;
export const toolbarIcons = {
    RECEPTION: {"id":"RECEPTION","x":0,"y":1,"width":45,"height":41,"tooltip":"toolbar.icon.tooltip.exitroom.hotelview","layers":[{"x":8,"y":5,"width":28,"height":28,"sprite":"/assets/flash/toolbar/icons/habbo.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}],"visibility":["VISIBLE_ROOM","VISIBLE_GAME_CENTER"]},
    HOME: {"id":"HOME","x":53,"y":1,"width":45,"height":41,"tooltip":"toolbar.icon.tooltip.exitroom.home","layers":[{"x":6,"y":5,"width":32,"height":30,"sprite":"/assets/flash/toolbar/icons/house.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}],"visibility":["VISIBLE_HOTEL","VISIBLE_NOOB"]},
    NAVIGATOR: {"id":"NAVIGATOR","x":106,"y":1,"width":45,"height":41,"tooltip":"toolbar.icon.label.navigator","layers":[{"x":0,"y":5,"width":44,"height":30,"sprite":"/assets/flash/toolbar/icons/rooms.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}],"visibility":["VISIBLE_HOTEL","VISIBLE_ROOM","VISIBLE_GAME_CENTER","VISIBLE_NOOB"]},
    PROGRESSION: {"id":"PROGRESSION","x":159,"y":1,"width":45,"height":41,"tooltip":"toolbar.icon.label.progression","layers":[{"x":0,"y":0,"width":44,"height":37,"sprite":"/assets/flash/toolbar/icons/progression.png","bitmapX":6,"bitmapY":1,"etched":true,"blend":1}],"visibility":["VISIBLE_ROOM"]},
    GAMES: {"id":"GAMES","x":212,"y":1,"width":45,"height":41,"tooltip":"toolbar.icon.label.games","layers":[{"x":6,"y":0,"width":33,"height":43,"sprite":"/assets/flash/toolbar/icons/game.png","bitmapX":4,"bitmapY":3,"etched":true,"blend":1}],"visibility":["VISIBLE_ROOM","VISIBLE_HOTEL"]},
    STORIES: {"id":"STORIES","x":265,"y":1,"width":45,"height":41,"tooltip":"toolbar.icon.label.stories","layers":[{"x":5,"y":1,"width":35,"height":37,"sprite":"/assets/flash/toolbar/icons/stories.png","bitmapX":0,"bitmapY":-1,"etched":true,"blend":1}],"visibility":["VISIBLE_HOTEL"]},
    CATALOGUE: {"id":"CATALOGUE","x":318,"y":1,"width":45,"height":41,"tooltip":"toolbar.icon.label.catalogue","layers":[{"x":4,"y":1,"width":37,"height":37,"sprite":"/assets/flash/toolbar/icons/catalog.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}],"visibility":["VISIBLE_ROOM","VISIBLE_HOTEL","VISIBLE_GAME_CENTER","VISIBLE_COLLAPSED","VISIBLE_NOOB"]},
    BUILDER: {"id":"BUILDER","x":371,"y":1,"width":45,"height":41,"tooltip":"toolbar.icon.label.builder","layers":[{"x":5,"y":1,"width":35,"height":37,"sprite":"/assets/flash/toolbar/icons/buildersclub.png","bitmapX":1,"bitmapY":2,"etched":true,"blend":1}],"visibility":["VISIBLE_ROOM","VISIBLE_HOTEL","VISIBLE_COLLAPSED","VISIBLE_NOOB"]},
    INVENTORY: {"id":"INVENTORY","x":424,"y":1,"width":45,"height":43,"tooltip":"toolbar.icon.label.inventory","layers":[{"x":0,"y":0,"width":44,"height":41,"sprite":"/assets/flash/toolbar/icons/inventory.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}],"visibility":["VISIBLE_ROOM","VISIBLE_COLLAPSED","VISIBLE_NOOB"]},
    MEMENU: {"id":"MEMENU","x":477,"y":1,"width":45,"height":45,"tooltip":"toolbar.icon.label.memenu","layers":[{"x":0,"y":-1,"width":45,"height":45,"sprite":"/assets/flash/toolbar/icons/me_bg.png","bitmapX":0,"bitmapY":0,"etched":false,"blend":0.9},{"x":1,"y":-1,"width":44,"height":41,"sprite":null,"bitmapX":0,"bitmapY":0,"etched":true,"blend":1},{"x":0,"y":-1,"width":45,"height":45,"sprite":"/assets/flash/toolbar/icons/me_circle.png","bitmapX":0,"bitmapY":0,"etched":false,"blend":1}],"visibility":["VISIBLE_ROOM","VISIBLE_HOTEL","VISIBLE_GAME_CENTER","VISIBLE_COLLAPSED","VISIBLE_NOOB"]},
    WIRED_MENU: {"id":"WIRED_MENU","x":530,"y":1,"width":45,"height":45,"tooltip":"toolbar.icon.label.wired_menu","layers":[{"x":3,"y":0,"width":38,"height":45,"sprite":"/assets/flash/toolbar/icons/wired.png","bitmapX":-1,"bitmapY":2,"etched":true,"blend":1}],"visibility":["VISIBLE_ROOM","VISIBLE_COLLAPSED","VISIBLE_NOOB"]},
    CAMERA: {"id":"CAMERA","x":583,"y":1,"width":45,"height":45,"tooltip":"camera.interface.title","layers":[{"x":3,"y":0,"width":38,"height":45,"sprite":"/assets/flash/toolbar/icons/camera.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}],"visibility":["VISIBLE_ROOM","VISIBLE_COLLAPSED","VISIBLE_NOOB"]},
} as const;
export const friendTools = {
    icon_all_friends: {"x":18,"y":5,"width":45,"height":41,"tooltip":"friend.bar.friends.title","layers":[{"x":0,"y":0,"width":32,"height":33,"sprite":"/assets/flash/toolbar/icons/friend_all.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}]},
    icon_find_friends: {"x":64,"y":5,"width":45,"height":41,"tooltip":"friend.bar.search.title","layers":[{"x":0,"y":0,"width":29,"height":33,"sprite":"/assets/flash/toolbar/icons/friend_search.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}]},
} as const;
export const friendControls = {
    btn_chat: {"x":0,"y":0,"width":25,"height":25,"tooltip":"","layers":[{"x":0,"y":0,"width":30,"height":30,"sprite":"/assets/flash/friends/icon-friendbar-chat.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}]},
    btn_visit: {"x":29,"y":0,"width":25,"height":25,"tooltip":"","layers":[{"x":0,"y":0,"width":30,"height":30,"sprite":"/assets/flash/friends/icon-friendbar-visit.png","bitmapX":0,"bitmapY":0,"etched":false,"blend":1}]},
    button_profile: {"x":58,"y":0,"width":25,"height":25,"tooltip":"","layers":[{"x":0,"y":0,"width":30,"height":30,"sprite":"/assets/flash/friends/icon-profile.png","bitmapX":0,"bitmapY":0,"etched":true,"blend":1}]},
} as const;
