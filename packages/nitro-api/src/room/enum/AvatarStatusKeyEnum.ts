/**
 * Keys of the flash avatar status string, as they arrive in a room unit update
 * (`IRoomAvatarAction.key`).
 *
 * Anything NOT listed here is a posture key and is an `AvatarActionStateType`
 * value ('sit', 'lay', ...) — these are the keys that mean something other than
 * "strike this pose".
 */
export enum AvatarStatusKeyEnum {
    /** the avatar is controlling a flat; the value is the controller level */
    FlatControl = 'flatctrl',
    /** holding up a numbered sign; the value is the sign id */
    Sign = 'sign',
    /** pet gesture; the value is the gesture name */
    PetGesture = 'gst',
    Wave = 'wav',
    Move = 'mv',
    Swim = 'swim',
    /** carry / use-item bookkeeping — carries no visual posture */
    WorkFlag = 'wf',
    /** trading — carries no visual posture */
    Trade = 'trd',
}
