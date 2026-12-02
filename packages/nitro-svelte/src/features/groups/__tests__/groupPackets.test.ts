import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    type IBinaryWriter,
} from '@nitrodevco/nitro-api';
import {
    CreateGuildComposer,
    GetGuildMembersComposer,
    GuildCreationInfoMessage,
    GuildMemberFurniCountInHQMessage,
    GuildMembershipsMessage,
    KickMemberComposer,
    DeactivateGuildComposer,
    GetGuildFurniContextMenuInfoComposer,
    GuildMembersMessage,
    HabboGroupDetailsMessage,
    IncomingHeader,
    OutgoingHeader,
    UpdateGuildBadgeComposer,
} from '@nitrodevco/nitro-packets';
import { guildDepartureId, finishGuildDeparture } from '../guildDeparture';
import { expect, it } from 'vitest';
import { incomingPacketFor, outgoingHeaderOf } from '#base/runtime/net/packetRegistry';

function creationFrame(writer: IBinaryWriter) {
    return new EvaWireDataWrapper(
        IncomingHeader.GuildCreationInfoMessage,
        new BinaryReader(writer.getBuffer()),
    );
}

it('reads server badge layer counts and writes the flat editor int count', () => {
    const w = new BinaryWriter().writeInt(10).writeInt(1);
    w.writeInt(301).writeString('Headquarters', true).writeByte(1);
    w.writeInt(2)
        .writeInt(5)
        .writeInt(11)
        .writeInt(4)
        .writeInt(101)
        .writeInt(9)
        .writeInt(7);
    const packet = creationFrame(w);
    const { costInCredits, ownedRooms, badgeParts } =
        new GuildCreationInfoMessage().parse(packet);
    expect(costInCredits).toBe(10);
    expect(ownedRooms).toEqual([
        { roomId: 301, name: 'Headquarters', hasControllers: true },
    ]);
    expect(badgeParts).toEqual([
        { partId: 5, colorId: 11, position: 4 },
        { partId: 101, colorId: 9, position: 7 },
    ]);
    expect(packet.bytesAvailable).toBe(false);
    const create = {
        name: 'Friends',
        description: 'Our room',
        roomId: 301,
        primaryColorId: 1,
        secondaryColorId: 2,
        badgeParts,
    };
    const expected = ['Friends', 'Our room', 301, 1, 2, 6, 5, 11, 4, 101, 9, 7];
    expect(new CreateGuildComposer(create).compose()).toEqual(expected);
    const operationId = '49ff9bf4-6523-4da4-8db5-bbf49fd0c119';
    expect(new CreateGuildComposer({ ...create, operationId }).compose()).toEqual([
        ...expected,
        operationId,
    ]);
    expect(
        new CreateGuildComposer({ ...create, operationId, quotedCost: 0 }).compose(),
    ).toEqual([...expected, operationId, 0]);
    expect(new UpdateGuildBadgeComposer({ guildId: 52, badgeParts }).compose()).toEqual(
        [52, 6, 5, 11, 4, 101, 9, 7],
    );
});

it('reads the hotel quote independently of a club requirement and preserves the legacy reply', () => {
    const frame = () => new BinaryWriter().writeInt(0).writeInt(0).writeInt(0);
    expect(new GuildCreationInfoMessage().parse(creationFrame(frame()))).toEqual({
        costInCredits: 0,
        ownedRooms: [],
        badgeParts: [],
    });
    for (const needsClub of [false, true]) {
        expect(
            new GuildCreationInfoMessage().parse(
                creationFrame(frame().writeByte(needsClub ? 1 : 0)),
            ),
        ).toEqual({ costInCredits: 0, ownedRooms: [], badgeParts: [], needsClub });
    }
});

it('rejects truncated and negative creation lists', () => {
    for (const w of [
        new BinaryWriter().writeInt(10).writeInt(-1),
        new BinaryWriter().writeInt(10).writeInt(0).writeInt(1),
    ]) {
        expect(() => new GuildCreationInfoMessage().parse(creationFrame(w))).toThrow();
    }
});

it('retains the confirmed departure identity until its matching membership reply', () => {
    const scope = 'departure-protocol-test';
    const id = guildDepartureId(scope, 5, 'kick', 80);
    expect(
        new KickMemberComposer({
            guildId: 5,
            playerId: 80,
            block: false,
            requestId: id,
        }).compose(),
    ).toEqual([5, 80, false, id]);
    expect(
        new DeactivateGuildComposer({ guildId: 5, requestId: id }).compose(),
    ).toEqual([5, id]);
    finishGuildDeparture(scope, 'another reply');
    expect(guildDepartureId(scope, 5, 'kick', 80)).toBe(id);
    const reply = new GuildMembershipsMessage().parse(
        creationFrame(new BinaryWriter().writeInt(0).writeString(id, true)),
    );
    expect(reply).toEqual({ guilds: [], requestId: id });
    finishGuildDeparture(scope, id);
    expect(guildDepartureId(scope, 5, 'kick', 80)).not.toBe(id);
});
it('addresses the placed guild item and accepts both versions of the HQ count', () => {
    expect(
        new GetGuildFurniContextMenuInfoComposer({
            objectId: 99,
            guildId: 7,
        }).compose(),
    ).toEqual([99, 7]);
    const frame = () => new BinaryWriter().writeInt(85).writeInt(3);
    const parse = (w: IBinaryWriter) =>
        new GuildMemberFurniCountInHQMessage().parse(
            new EvaWireDataWrapper(1770, new BinaryReader(w.getBuffer())),
        );
    expect(parse(frame())).toEqual({ playerId: 85, furniCount: 3 });
    expect(parse(frame().writeInt(7))).toEqual({
        playerId: 85,
        furniCount: 3,
        guildId: 7,
    });
});

it('registers both ends of the roster and preserves its filter order', () => {
    expect(outgoingHeaderOf(GetGuildMembersComposer)).toBe(
        OutgoingHeader.GetGuildMembersComposer,
    );
    expect(incomingPacketFor(1895)).toBe(GuildMembersMessage);
    expect(incomingPacketFor(3676)).toBe(HabboGroupDetailsMessage);
    expect(
        new GetGuildMembersComposer({
            guildId: 7,
            pageIndex: 2,
            nameFilter: 'ada',
            searchType: 1,
        }).compose(),
    ).toEqual([7, 2, 'ada', 1]);
});
