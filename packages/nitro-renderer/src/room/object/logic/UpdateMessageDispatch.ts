import type { IRoomObjectUpdateMessage } from '@nitrodevco/nitro-api';

export type UpdateMessageCtor<M extends IRoomObjectUpdateMessage = IRoomObjectUpdateMessage> =
    abstract new (...args: never[]) => M;

type LogicCtor = abstract new (...args: never[]) => object;

export type NextStage = (message: IRoomObjectUpdateMessage) => void;

// one class level's message handling; call next() to run the ancestor levels,
// exactly where the legacy override called super.processUpdateMessage
export type MessageStage<L> = (logic: L, message: IRoomObjectUpdateMessage, next: NextStage) => void;

// ctor-keyed handlers for one level; lookup walks the message's class chain so
// subclass instances match ancestor keys exactly like the legacy instanceof did
export class UpdateHandlerMap<L> {
    private _handlers = new Map<UpdateMessageCtor, (logic: L, message: never) => void>();

    public on<M extends IRoomObjectUpdateMessage>(ctor: UpdateMessageCtor<M>, handler: (logic: L, message: M) => void): this {
        this._handlers.set(ctor, handler as (logic: L, message: never) => void);

        return this;
    }

    public dispatch(logic: L, message: IRoomObjectUpdateMessage): boolean {
        let ctor: unknown = message.constructor;

        while (typeof ctor === 'function') {
            const handler = this._handlers.get(ctor as UpdateMessageCtor);

            if (handler) {
                (handler as (logic: L, message: IRoomObjectUpdateMessage) => void)(logic, message);

                return true;
            }

            ctor = Object.getPrototypeOf(ctor);
        }

        return false;
    }
}

const STAGES = new Map<LogicCtor, MessageStage<never>>();
const PIPELINES = new Map<LogicCtor, (logic: never, message: IRoomObjectUpdateMessage) => void>();

// each editable base registers its stage once per class (static block)
export function registerMessageStage<L>(ctor: abstract new (...args: never[]) => L, stage: MessageStage<L>): void {
    STAGES.set(ctor as LogicCtor, stage as MessageStage<never>);
    PIPELINES.clear();
}

// compose the stage chain starting at `ctor`: most-derived stage runs first and
// descends through next(), mirroring the legacy super chain
function buildPipeline(ctor: LogicCtor): (logic: never, message: IRoomObjectUpdateMessage) => void {
    const stages: MessageStage<never>[] = [];

    for (let c: unknown = ctor; typeof c === 'function'; c = Object.getPrototypeOf(c)) {
        const stage = STAGES.get(c as LogicCtor);

        if (stage) stages.push(stage);
    }

    let run: (logic: never, message: IRoomObjectUpdateMessage) => void = () => undefined;

    for (let i = stages.length - 1; i >= 0; i--) {
        const stage = stages[i];
        const inner = run;

        run = (logic, message) => stage(logic, message, m => inner(logic, m));
    }

    return run;
}

function pipelineFor(ctor: LogicCtor): (logic: never, message: IRoomObjectUpdateMessage) => void {
    let pipeline = PIPELINES.get(ctor);

    if (!pipeline) {
        pipeline = buildPipeline(ctor);

        PIPELINES.set(ctor, pipeline);
    }

    return pipeline;
}

// the base entry point: run every registered level of the instance's class chain
export function runMessagePipeline(logic: object, message: IRoomObjectUpdateMessage): void {
    pipelineFor(logic.constructor as LogicCtor)(logic as never, message);
}

// run only the stages ABOVE `ctor` (exclusive) — the legacy "skip my own level"
// super call shape (FurnitureLogic replays a stored rotate through MovingObjectLogic)
export function runAncestorStages(ctor: LogicCtor, logic: object, message: IRoomObjectUpdateMessage): void {
    pipelineFor(Object.getPrototypeOf(ctor) as LogicCtor)(logic as never, message);
}
