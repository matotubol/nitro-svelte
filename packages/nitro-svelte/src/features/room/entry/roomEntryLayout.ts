// habbo-navigator-com: doorbell_xml, password_input_xml, nav_simple_alert_xml.
// habbo-room-ui-com: doorbell, doorbell_list_entry. Regions are relative to the frame content.

export const roomDoorLayout = {
    position: { x: 131, y: 129 },
    width: 270,
    height: 182,
    name: { x: 10, y: 14, width: 240, height: 17 },
    message: { x: 10, y: 35, width: 240, height: 66 },
    actions: { x: 10, y: 108, width: 240, height: 36 },
    cancel: { x: 3, y: 8, width: 83, height: 17 },
    confirm: { x: 45, y: 4, width: 190, height: 28 },
} as const;

export const roomPasswordLayout = {
    position: { x: 100, y: 74 },
    width: 237,
    height: 217,
    name: { x: 10, y: 16, width: 176, height: 16 },
    message: { x: 10, y: 35, width: 205, height: 68 },
    label: { x: 10, y: 107, width: 97, height: 21 },
    input: { x: 113, y: 107, width: 100, height: 19 },
    actions: { x: 10, y: 142, width: 207, height: 34 },
    cancel: { x: 0, y: 8, width: 83, height: 17 },
    confirm: { x: 110, y: 3, width: 188, height: 28 },
} as const;

export const roomEntryAlertLayout = {
    width: 193,
    height: 157,
    message: { x: 12, y: 14, width: 160, height: 78 },
    confirm: { x: 62, y: 97, width: 60, height: 22 },
} as const;

export const roomDoorbellLayout = {
    position: { x: 95, y: 55 },
    width: 249,
    height: 165,
    message: { x: 10, y: 13, width: 215, height: 32 },
    entries: { x: 10, y: 48, width: 217, height: 82 },
    row: {
        width: 200,
        height: 20,
        name: { x: 3, y: 1, width: 147, height: 17 },
        accept: { x: 155, y: 4, width: 18, height: 15 },
        deny: { x: 180, y: 4, width: 15, height: 13 },
    },
} as const;
