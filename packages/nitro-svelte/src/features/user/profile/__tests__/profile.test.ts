import { Byte } from '@nitrodevco/nitro-api';
import {
    ExtendedProfileMessage,
    GetExtendedProfileComposer,
    IncomingHeader,
    ExtendedProfileChangedMessage,
    BlockListMessage,
    BlockUserUpdateMessage,
    RelationshipStatusInfoEventMessage,
    BlockUserComposer,
    UnblockUserComposer,
    BlockListInitComposer,
} from '@nitrodevco/nitro-packets';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { socket } from '#base/runtime/net/socket.svelte';
import {
    decodePackets,
    encodePacket,
    type WireValue,
} from '#base/runtime/net/wireCodec';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { user } from '../../user.state.svelte';
import { profile } from '../profile.state.svelte';
import { clearPlayerDetails, getPlayerDetails } from '../playerDetails.state.svelte';
import { playerBlocks } from '../../playerBlocks.state.svelte';
import { incomingPacketFor, outgoingHeaderOf } from '#base/runtime/net/packetRegistry';
import { croppedAvatarWidget } from '#base/ui/avatar/avatarWidget';
import { resizedLayoutPosition } from '#base/ui/layout/layout';
import { profileLayout } from '../profileLayout.generated';

function response(id: number, status = 1, tail: WireValue[] = []) {
    const frame = encodePacket(IncomingHeader.ExtendedProfileMessage, [
        id,
        'Reader',
        'hd-180-1',
        '',
        '25-11-2026',
        20,
        3,
        false,
        false,
        new Byte(status),
        1,
        17,
        'Book club',
        'b09024s32024',
        'FFFFFF',
        'FF0000',
        true,
        id,
        true,
        0,
        true,
        false,
        4,
        0,
        0,
        false,
        false,
        ...tail,
    ]);
    return new ExtendedProfileMessage().parse(decodePackets(frame).wrappers[0]);
}

beforeEach(() => {
    vi.useFakeTimers();
    socket.phase = 'ready';
    vi.spyOn(socket, 'send').mockImplementation(() => {});
    user.setUserInfo({ ...user.info, userId: 7 });
});
afterEach(() => {
    profile.disconnect();
    clearPlayerDetails();
    playerBlocks.reset();
    user.reset();
    socket.phase = 'idle';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('requests the selected player by account ID and ignores obsolete and closed profile replies', () => {
    profile.open(7);
    expect(vi.mocked(socket.send).mock.calls[0][0]).toBeInstanceOf(
        GetExtendedProfileComposer,
    );
    expect(vi.mocked(socket.send).mock.calls[0][0].compose()).toEqual([7]);
    profile.open(12);
    profile.receive(response(7));
    expect(profile.data).toBeUndefined();
    profile.receive(response(12));
    expect(profile.data?.guilds[0].groupName).toBe('Book club');
    profile.receiveMemberships({ guilds: [] });
    expect(profile.data?.guilds).toHaveLength(1);
    profile.close();
    profile.receive(response(12));
    expect(windows.isVisible('profile')).toBe(false);
    expect(profile.data).toBeUndefined();
});

it('updates the open own membership panel on the authoritative favourite/roster response', () => {
    profile.open(7);
    profile.receive(response(7));
    profile.receiveMemberships({ guilds: [] });
    expect(profile.data?.guilds).toEqual([]);
    vi.advanceTimersByTime(10000);
    expect(profile.timedOut).toBe(false);
});

it('decodes hidden status and the long badge summary while still accepting the shorter Turbo profile', () => {
    expect(response(7).badgeSummary).toBeUndefined();
    const data = response(7, 2, [12, 4, 1, new Byte(2), 7, 256]);
    expect(data.onlineStatus).toBe(2);
    expect(data.isOnline).toBe(false);
    expect(data.badgeSummary).toEqual({
        total: 12,
        achievementLevel: 4,
        rarities: [{ rarity: 2, count: 7 }],
        rank: 256,
    });
    expect(() => response(7, 2, [12, 4, 1])).toThrow();
});

it('uses the selected room account’s favourite and never opens a background profile', () => {
    const releaseA = profile.inspectRoomPlayer(7);
    releaseA();
    const releaseB = profile.inspectRoomPlayer(12);
    profile.receive(response(7));
    expect(getPlayerDetails(7)).toBeUndefined();
    const data = response(12);
    profile.receive({
        ...data,
        guilds: [{ ...data.guilds[0], groupId: 3, favourite: false }, ...data.guilds],
    });
    expect(getPlayerDetails(12)?.favouriteGroup?.groupId).toBe(17);
    expect(windows.isVisible('profile')).toBe(false);
    profile.receive({ ...data, isHidden: true });
    expect(getPlayerDetails(12)?.favouriteGroup).toBeUndefined();
    releaseB();
    profile.refresh(12);
    const count = vi.mocked(socket.send).mock.calls.length;
    profile.receive(data);
    expect(vi.mocked(socket.send)).toHaveBeenCalledTimes(count);
    expect(getPlayerDetails(12)?.favouriteGroup).toBeUndefined();
});

it('removes the active badge as soon as Turbo confirms clearing the favourite', () => {
    profile.inspectRoomPlayer(7);
    profile.receive(response(7));
    expect(getPlayerDetails(7)?.favouriteGroup?.badgeCode).toBe('b09024s32024');
    profile.receiveMemberships({ guilds: [] });
    expect(getPlayerDetails(7)?.favouriteGroup).toBeNull();
});

it('routes Turbo relationship, profile change, and block messages and consumes every field', () => {
    function frame(header: number, values: WireValue[]) {
        const wrapper = decodePackets(encodePacket(header, values)).wrappers[0];
        const parser = incomingPacketFor(header);
        if (!parser) throw new Error('Missing incoming header ' + header);
        const data = new parser().parse(wrapper);
        expect(wrapper.bytesAvailable).toBe(false);
        return data;
    }
    expect(incomingPacketFor(3841)).toBe(RelationshipStatusInfoEventMessage);
    expect(frame(3841, [12, 1, 2, 3, 27, 'Friend', 'hd-180-1'])).toEqual({
        userId: 12,
        entries: [
            { type: 2, count: 3, userId: 27, name: 'Friend', figure: 'hd-180-1' },
        ],
    });
    expect(frame(3841, [12, 0])).toEqual({ userId: 12, entries: [] });
    expect(() => frame(3841, [12, -1])).toThrow();
    expect(() => frame(3841, [12, 1, 2])).toThrow();
    expect(incomingPacketFor(2051)).toBe(ExtendedProfileChangedMessage);
    expect(frame(2051, [27])).toEqual({ userId: 27 });
    expect(incomingPacketFor(214)).toBe(BlockListMessage);
    expect(frame(214, [2, 12, 27])).toEqual({ userIds: [12, 27] });
    expect(incomingPacketFor(219)).toBe(BlockUserUpdateMessage);
    expect(frame(219, [1, 27])).toEqual({ result: 1, userId: 27 });
    expect(outgoingHeaderOf(BlockListInitComposer)).toBe(2610);
    expect(outgoingHeaderOf(BlockUserComposer)).toBe(2371);
    expect(outgoingHeaderOf(UnblockUserComposer)).toBe(1231);
    playerBlocks.change(27, true);
    expect(playerBlocks.has(27)).toBe(false);
    expect(vi.mocked(socket.send).mock.lastCall?.[0].compose()).toEqual([27]);
    expect(playerBlocks.receiveUpdate({ result: 1, userId: 27 })).toBe(true);
    expect(playerBlocks.receiveUpdate({ result: 1, userId: 27 })).toBe(false);
    expect(playerBlocks.receiveUpdate({ result: -1, userId: 27 })).toBe(false);
    expect(playerBlocks.has(27)).toBe(true);
    expect(playerBlocks.receiveUpdate({ result: 0, userId: 27 })).toBe(true);
    expect(playerBlocks.receiveUpdate({ result: 0, userId: 27 })).toBe(false);
    expect(playerBlocks.has(27)).toBe(false);
});

it('grows beyond the avatar placeholder and retains the XML anchors for body and head', () => {
    const r = profileLayout.regions;
    const full = r['itemlist1/top/top_left/avatar/avatar_image'];
    const head = r[profileLayout.relationships[0].head];
    expect(croppedAvatarWidget(full)).toMatchObject({ direction: 2, headOnly: false });
    expect(croppedAvatarWidget(head)).toMatchObject({ direction: 4, headOnly: true });
    expect(resizedLayoutPosition(full, 52, 98)).toEqual({ x: 1, y: 0 });
    expect(resizedLayoutPosition(head, 41, 46)).toEqual({ x: 191, y: -10 });
    const check = r['itemlist1/top/top_left/user_info/status/friendstatus/ok_icon'];
    expect(check).toMatchObject({ style: 8, width: 16, height: 16, color: '#3ce600' });
});

it('retains the left and right edges of the profile shortcuts as the translated captions resize', () => {
    const r = profileLayout.regions;
    const looks = r['itemlist1/top/top_left/change_own_attributes/change_looks'];
    const badges = r['itemlist1/top/top_left/change_own_attributes/change_badges'];
    for (const width of [54, 81, 122]) {
        expect(resizedLayoutPosition(looks, width, 17)).toEqual({ x: 0, y: 0 });
        expect(resizedLayoutPosition(badges, width, 17)).toEqual({
            x: badges.x + badges.width - width,
            y: 0,
        });
    }
});
