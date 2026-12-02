import {
    NitroLogger,
    RoomControllerLevelEnum,
    RoomDoorModeEnum,
    RoomObjectCategoryEnum,
} from '@nitrodevco/nitro-api';
import {
    ClickCharacterComposer,
    ClickFurniComposer,
    DiceOffComposer,
    EnterOneWayDoorComposer,
    MoveAvatarComposer,
    OpenFlatConnectionComposer,
    QuitComposer,
    SetRandomStateComposer,
    ThrowDiceComposer,
    TeleporterReadyComposer,
    type TeleporterArrivalMessageType,
    UseFurnitureComposer,
    UseWallItemComposer,
} from '@nitrodevco/nitro-packets';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import { GetNitroStage } from '@nitrodevco/nitro-renderer';

import { config } from '#base/runtime/config/config.state.svelte';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { roomScope } from '#base/runtime/session/scopes';

import type { RoomPolicyModule } from './policy/RoomPolicy';
import { RoomPolicy } from './policy/RoomPolicy';

/** `unknown1` on the enter composer — flash's "entered from a room list" flag. */
const ENTER_FROM_LIST = -1;
/** `forward.type` value meaning "the id is a room id" (index.html sets this from `?room=`). */
const FORWARD_TYPE_ROOM = 2;
/** nitro-react's auto-join param; accepted so both spellings work. */
const ROOM_ID_PARAM = 'roomId';

/* Deliberately app-local rather than the packet shapes: these are deferral records, and
   binding them to one emulator's field order is what CONTRIBUTION.md forbids. */
type EntryTile = { x: number; y: number; rotation: number };
type FloorPlan = { modelData: string; fixedWallsHeight: number };

/**
 * `entering` — entry requested or connected, waiting for RoomReady to create the stage.
 * `loading`  — the RoomStage exists, the floor plan has not been parsed.
 * `ready`    — planes are built; furniture and avatars stream in on top.
 * `failed`   — the floor plan could not be parsed; the visit is unrecoverable.
 */
export type RoomPhase = 'idle' | 'entering' | 'loading' | 'ready' | 'failed';

/*
 * One room visit. Two arrival orders are handled explicitly because both fail
 * silently: parseFloorPlan only honours the entry tile if setEntryTile already ran,
 * and a furniture item whose typeId cannot be resolved to a name is dropped for good
 * while furnidata is a 39MB download that often lands after the room.
 */
export class RoomState {
    phase: RoomPhase = $state('idle');
    id: number | undefined = $state(undefined);
    isOwner = $state(false);
    isNoobLobby = $state(false);
    allowsPets = $state(false);
    /** granted rights in THIS room; owning it is announced separately and outranks it */
    controllerLevel: RoomControllerLevelEnum = $state(RoomControllerLevelEnum.None);
    /** watching a game rather than standing in the room: no walking, no interaction */
    isSpectator = $state(false);

    /** raw: the RoomStage is an engine object graph, never a reactive proxy */
    stage: RoomStage | undefined = $state.raw(undefined);

    /*
     * True while the `?room=` boot forward is still on its way to being presentable:
     * the boot loading screen holds over the shell so a refresh into a room paints a
     * finished room, never the pop-in cascade. In-session entries never set it, so
     * navigator visits stay instant. Deliberately NOT cleared by reset() — reset runs
     * inside connect() while the forward is mid-flight; this keys on the first session
     * entry, not on any one room.
     */
    initialEntryPending = $state(false);

    readonly isInRoom: boolean = $derived(
        this.phase === 'loading' || this.phase === 'ready',
    );

    private entryTile: EntryTile | undefined;
    private floorPlan: FloorPlan | undefined;
    private pendingFurniture: ((stage: RoomStage) => void)[] = [];
    private policy: RoomPolicy | undefined;
    private pendingArrival = $state.raw<TeleporterArrivalMessageType>();
    private sawArrivalFrame = false;
    readonly awaitingTeleporterView = $derived(!!this.pendingArrival);
    /*
     * Handed in by the domain entry point (handlers/register.svelte) before the
     * lifecycle handler that opens a room is installed. Importing the list here
     * instead would close a value cycle: every policy module imports this state.
     */
    private policyModules: readonly RoomPolicyModule[] = [];
    /*
     * Re-entry intent, deliberately NOT cleared by reset(). roomScope is a child of
     * connectionScope, so a reconnect disposes the room; without this the player
     * would be left in no room at all.
     */
    private lastRoomId: number | undefined;
    /** the password that got us into lastRoomId, so re-entry clears the same door */
    private lastEntryPassword = '';
    /** the password riding the in-flight enter; consumed when the server connects us */
    private pendingEntry: { roomId: number; password: string } | undefined;
    /*
     * The epoch whose handshake has been served, deliberately NOT cleared by reset():
     * reset() runs on every room change within one connection, so clearing it there
     * would scope this to the room rather than to the connection it keys on.
     */
    private resumedEpoch: number | undefined;
    private hasForwarded = false;

    constructor() {
        roomScope.onReset(() => this.reset());
    }

    // ---- actions (the only place room composers are sent) ----

    enter(roomId: number, password = ''): void {
        if (roomId <= 0) return;

        this.pendingEntry = { roomId, password };
        this.phase = 'entering';

        socket.send(
            new OpenFlatConnectionComposer({
                roomId,
                password,
                unknown1: ENTER_FROM_LIST,
            }),
        );
    }

    leave(): void {
        if (this.phase === 'idle' || this.phase === 'entering') return;

        socket.send(new QuitComposer({}));

        // a failed visit cannot count on the server's CloseConnection round-trip
        if (this.phase === 'failed') this.close();
    }

    /** A denied or abandoned entry: the enter composer went out, no room came back. */
    cancelEntry(): void {
        this.pendingEntry = undefined;
        // a door prompt or an error dialog takes over from the loading screen
        this.initialEntryPending = false;

        if (this.phase === 'entering') this.phase = 'idle';
    }

    /**
     * Called by boot once config is parsed: a configured `?room=` forward keeps the
     * loading screen up until that first room is presentable (or the attempt dies).
     */
    armInitialEntry(): void {
        this.initialEntryPending = this.forwardRoomId() !== undefined;
    }

    /** One gate for every pointer intent below: a spectator watches, and does nothing. */
    private get canInteract(): boolean {
        return this.isInRoom && !this.isSpectator;
    }

    /* Pointer intent, sent as-is: the server runs the pathfinder and answers with unit
       updates, so there is no optimistic state to unwind when it says no. */
    walkTo(x: number, y: number): void {
        if (!this.canInteract) return;

        socket.send(new MoveAvatarComposer({ targetX: x, targetY: y }));
    }

    /* Wall items ride the same packet negated: one id space on the wire, two here. */
    clickFurni(objectId: number, category: RoomObjectCategoryEnum): void {
        if (!this.canInteract) return;

        socket.send(
            new ClickFurniComposer({
                objectId:
                    category === RoomObjectCategoryEnum.Wall
                        ? -Math.abs(objectId)
                        : objectId,
                param: 0,
            }),
        );
    }

    clickUser(objectId: number): void {
        if (!this.canInteract) return;

        socket.send(new ClickCharacterComposer({ objectId }));
    }

    /* What a double click means. Wall items get their own packet here, not a negated id. */
    useFurni(objectId: number, category: RoomObjectCategoryEnum, param: number): void {
        if (!this.canInteract) return;

        socket.send(
            category === RoomObjectCategoryEnum.Wall
                ? new UseWallItemComposer({ objectId, param })
                : new UseFurnitureComposer({ objectId, param }),
        );
    }

    enterOneWayDoor(objectId: number): void {
        if (!this.canInteract) return;

        socket.send(new EnterOneWayDoorComposer({ objectId }));
    }

    throwDice(objectId: number): void {
        if (this.canInteract) socket.send(new ThrowDiceComposer({ objectId }));
    }

    closeDice(objectId: number): void {
        if (this.canInteract) socket.send(new DiceOffComposer({ objectId }));
    }

    randomizeFurniState(objectId: number, param: number): void {
        if (!this.canInteract) return;

        socket.send(new SetRandomStateComposer({ objectId, param }));
    }

    /*
     * Called once per connection epoch, after the session authenticates. Re-entering the
     * room the player was in takes precedence over the URL: `?room=` is a starting point,
     * and re-forwarding would drag someone who has since walked elsewhere back.
     *
     * `?room=` reaches us through the forward.* keys index.html writes; `?roomId=` is
     * nitro-react's spelling and arrives as a raw URL param. Both are accepted.
     */
    resumeSession(): void {
        if (this.resumedEpoch === socket.epoch) return;

        this.resumedEpoch = socket.epoch;

        if (this.lastRoomId) {
            // the avatar was removed server-side with the old session; walk back
            // in through the same door with the same credentials
            this.enter(this.lastRoomId, this.lastEntryPassword);

            return;
        }

        if (this.hasForwarded) return;

        const roomId = this.forwardRoomId();

        if (!roomId) return;

        this.hasForwarded = true;

        this.enter(roomId);
    }

    private forwardRoomId(): number | undefined {
        const forwardType = config.getNumber('forward.type') ?? -1;
        const candidate =
            forwardType === FORWARD_TYPE_ROOM
                ? (config.getNumber('forward.id') ?? 0)
                : (config.getNumber(ROOM_ID_PARAM) ?? 0);

        return candidate > 0 ? candidate : undefined;
    }

    // ---- lifecycle ----

    /** OpenConnection starts a new visit, including a re-entry into the same room. */
    connect(roomId: number): void {
        // the previous visit dies before any of the next one's data lands
        roomScope.reset();

        this.id = roomId;
        this.lastRoomId = roomId;
        // A teleporter can open a visit while another door request is outstanding.
        this.lastEntryPassword =
            this.pendingEntry?.roomId === roomId ? this.pendingEntry.password : '';
        this.pendingEntry = undefined;
        this.phase = 'entering';
    }

    waitForTeleporterView(arrival: TeleporterArrivalMessageType): void {
        if (!this.stage || this.id !== arrival.roomId) return;
        this.pendingArrival = arrival;
        this.sawArrivalFrame = false;
    }

    checkTeleporterView(): void {
        const arrival = this.pendingArrival;
        const stage = this.stage;
        if (!arrival || !stage || this.id !== arrival.roomId) return;
        const ready =
            this.phase === 'ready' &&
            stage.objects.get(RoomObjectCategoryEnum.Floor, arrival.itemId)?.isReady &&
            stage.objects.get(RoomObjectCategoryEnum.Unit, arrival.avatarId)?.isReady;
        if (!ready || !this.sawArrivalFrame) {
            this.sawArrivalFrame = !!ready;
            return;
        }
        // One rendered frame separates the two observations of the initialized objects.
        this.pendingArrival = undefined;
        socket.send(new TeleporterReadyComposer({ visit: arrival.visit }));
    }

    /** RoomReady also establishes unsolicited sessions, as AS3 sessionReinitialize does. */
    open(roomId: number, worldType = ''): void {
        if (this.id !== roomId) this.connect(roomId);

        // Repeated readiness for this visit must not erase objects, rights or credentials.
        if (this.stage) {
            this.stage.update.setWorldType(worldType);

            return;
        }

        const stage = GetNitroStage().createRoom(roomId);

        stage.update.setWorldType(worldType);
        GetNitroStage().setActiveRoom(roomId);

        this.stage = stage;
        this.phase = 'loading';

        this.policy = new RoomPolicy(stage, this.policyModules);

        this.applyFloorPlan();
    }

    /** Install the ordered policy list. Call once, before the first open(). */
    setPolicyModules(modules: readonly RoomPolicyModule[]): void {
        this.policyModules = modules;
    }

    close(): void {
        // a deliberate leave (or a server kick): nothing to resume into
        this.lastRoomId = undefined;
        this.lastEntryPassword = '';
        this.pendingEntry = undefined;
        this.initialEntryPending = false;

        roomScope.reset();
    }

    setOwner(isOwner: boolean): void {
        this.isOwner = isOwner;
    }

    setEntrySettings(
        roomId: number,
        mode: RoomDoorModeEnum,
        allowsPets: boolean,
    ): void {
        if (roomId !== this.id) return;
        this.isNoobLobby = mode === RoomDoorModeEnum.NoobLobby;
        this.allowsPets = allowsPets;
    }

    setControllerLevel(level: RoomControllerLevelEnum): void {
        this.controllerLevel = level;
    }

    setSpectator(isSpectator: boolean): void {
        this.isSpectator = isSpectator;
    }

    // ---- floor plan (order-independent) ----

    setEntryTile(tile: EntryTile): void {
        this.entryTile = tile;

        // arrived after the plan: the door was picked without this constraint
        if (this.floorPlan) this.applyFloorPlan();
    }

    setFloorPlan(modelData: string, fixedWallsHeight: number): void {
        this.floorPlan = { modelData, fixedWallsHeight };

        this.applyFloorPlan();
    }

    private applyFloorPlan(): void {
        const stage = this.stage;
        const plan = this.floorPlan;

        if (!stage || !plan) return;

        if (this.entryTile)
            stage.update.setEntryTile(
                this.entryTile.x,
                this.entryTile.y,
                this.entryTile.rotation,
            );

        try {
            stage.parseFloorPlan(plan.modelData, plan.fixedWallsHeight);

            this.phase = 'ready';
            this.initialEntryPending = false;
        } catch (err) {
            NitroLogger.error('RoomState: failed to parse the floor plan', err);

            // without planes the visit can never complete; surface it instead of
            // leaving the loading veil up forever
            this.phase = 'failed';
        }
    }

    // ---- furniture deferral ----

    /** Runs `apply` now if furnidata is parsed, otherwise when it lands. */
    withFurniData(apply: (stage: RoomStage) => void): void {
        const stage = this.stage;

        if (!stage) return;

        if (furniData.isReady) {
            apply(stage);

            return;
        }

        this.pendingFurniture.push(apply);
    }

    flushPendingFurniture(): void {
        const stage = this.stage;

        if (!stage || !this.pendingFurniture.length) return;

        const queued = this.pendingFurniture;

        this.pendingFurniture = [];

        for (const apply of queued) {
            try {
                apply(stage);
            } catch (err) {
                NitroLogger.error('RoomState: deferred furniture update failed', err);
            }
        }
    }

    reset(): void {
        this.pendingArrival = undefined;
        this.sawArrivalFrame = false;
        // release before destroy: the policy holds subscriptions on buses that
        // outlive the room, and a canvas cursor it has to hand back
        this.policy?.dispose();
        this.policy = undefined;

        this.stage?.dispose();

        this.stage = undefined;
        this.id = undefined;
        this.phase = 'idle';
        this.isOwner = false;
        this.isNoobLobby = false;
        this.allowsPets = false;
        this.controllerLevel = RoomControllerLevelEnum.None;
        this.isSpectator = false;
        this.entryTile = undefined;
        this.floorPlan = undefined;
        this.pendingFurniture = [];
    }
}

export const room = new RoomState();
