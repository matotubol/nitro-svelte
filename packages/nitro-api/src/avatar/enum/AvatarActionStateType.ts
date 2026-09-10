export enum AvatarActionStateType {
    None = '',
    CarryObject = 'cri',
    Dance = 'dance',
    Effect = 'fx',

    // Expressions
    Expression = 'expression',
    BlowAKiss = 'blow',
    Cry = 'cry',
    Idle = 'idle',
    Laugh = 'laugh',
    Respect = 'respect',
    RideJump = 'ridejump',
    SnowboardOllie = 'sbollie',
    Snowboard360 = 'sb360',
    SnowboardUp = 'sbup',
    SnowboardSquat = 'sbsq',
    Wave = 'wave',
    SixSeven = '67',

    // Gestures
    Gesture = 'gest',
    Angry = 'agr',
    Sad = 'sad',
    Smile = 'sml',
    Surprised = 'srp',

    // Guide & Status
    GuideStatus = 'guide',
    Muted = 'muted',
    PlayingGame = 'playing_game',

    // Pet Gestures
    PetBlink = 'eyb',
    PetCrazy = 'crz',
    PetJoy = 'joy',
    PetMiserable = 'mis',
    PetPuzzled = 'puz',
    PetTongue = 'tng',

    // Postures
    Posture = 'posture',
    Float = 'float',
    Lay = 'lay',
    Sit = 'sit',
    Stand = 'std',
    Swim = 'swim',
    Walk = 'mv',

    // Other Actions
    Sign = 'sign',
    Sleep = 'Sleep',
    Talk = 'talk',
    Blink = 'blink',
    Typing = 'typing',
    UseObject = 'usei',
    Vote = 'vote',

    // Snowwar
    SnowwarDieBack = 'swdieback',
    SnowwarDieFront = 'swdiefront',
    SnowwarPick = 'swpick',
    SnowwarRun = 'swrun',
    SnowwarThrow = 'swthrow',
}

export class AvatarActionStateTypeUtilities {
    // Wire gesture ids, spelled out for the same reason as EXPRESSION_MAP below:
    // the chat packet's gesture field indexes straight into this table.
    public static GESTURE_MAP: Readonly<Record<number, AvatarActionStateType>> = {
        0: AvatarActionStateType.None,
        1: AvatarActionStateType.Smile,
        2: AvatarActionStateType.Angry,
        3: AvatarActionStateType.Surprised,
        4: AvatarActionStateType.Sad,
        5: AvatarActionStateType.PetJoy,
        6: AvatarActionStateType.PetCrazy,
        7: AvatarActionStateType.PetTongue,
        8: AvatarActionStateType.PetBlink,
        9: AvatarActionStateType.PetMiserable,
        10: AvatarActionStateType.PetPuzzled,
    };

    /*
     * Wire expression ids, spelled out. This was an array whose INDEX was the wire
     * id, so inserting or reordering one line silently renumbered every id above it
     * — CONTRIBUTION.md (Reuse): "Assign wire numbers explicitly; never depend on
     * declaration order." The numbers below reproduce the previous positions exactly.
     */
    public static EXPRESSION_MAP: Readonly<Record<number, AvatarActionStateType>> = {
        0: AvatarActionStateType.None,
        1: AvatarActionStateType.Wave,
        2: AvatarActionStateType.BlowAKiss,
        3: AvatarActionStateType.Laugh,
        4: AvatarActionStateType.Cry,
        5: AvatarActionStateType.Idle,
        6: AvatarActionStateType.Dance,
        7: AvatarActionStateType.Respect,
        8: AvatarActionStateType.SnowboardOllie,
        9: AvatarActionStateType.Snowboard360,
        10: AvatarActionStateType.RideJump,
        67: AvatarActionStateType.SixSeven,
    };

    public static getExpression(
        expressionId: number,
    ): AvatarActionStateType | undefined {
        return AvatarActionStateTypeUtilities.EXPRESSION_MAP[expressionId];
    }

    public static getExpressionId(expression: AvatarActionStateType): number {
        for (const [id, state] of Object.entries(
            AvatarActionStateTypeUtilities.EXPRESSION_MAP,
        ))
            if (state === expression) return Number(id);

        // -1 is the legacy 'not an expression' answer indexOf used to give
        return -1;
    }

    public static getExpressionTimeout(expressionId: number): number {
        switch (expressionId) {
            case 67:
                return 990;
            case 1:
                return 5000;
            case 2:
                return 1400;
            case 3:
                return 2000;
            case 4:
                return 2000;
            case 5:
                return 0;
            case 6:
                return 700;
            case 7:
                return 2000;
            case 8:
                return 1500;
            case 9:
                return 1500;
            case 10:
                return 1500;
            default:
                return 0;
        }
    }

    public static getGestureId(gesture: AvatarActionStateType): number {
        for (const [id, state] of Object.entries(
            AvatarActionStateTypeUtilities.GESTURE_MAP,
        ))
            if (state === gesture) return Number(id);

        // -1 is the legacy 'not a gesture' answer indexOf used to give
        return -1;
    }

    public static getGesture(gestureId: number): AvatarActionStateType | undefined {
        return AvatarActionStateTypeUtilities.GESTURE_MAP[gestureId];
    }
}
