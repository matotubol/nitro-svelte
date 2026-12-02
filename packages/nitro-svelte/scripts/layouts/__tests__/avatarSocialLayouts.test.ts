import { expect, it } from 'bun:test';
import { avatarMenuLayout } from '../../../src/features/room/avatarInfo/layouts/avatarMenuLayout';
import { profileLayout } from '../../../src/features/user/profile/profileLayout.generated';

it('retains the distinct Flash styles, coordinates and native icon frame of the two friendship buttons', () => {
    const r = avatarMenuLayout.request.regions;
    expect(r['bubble1/accept_button']).toMatchObject({
        tag: 'container_button',
        style: 3,
        x: 99,
        y: 42,
        width: 90,
        height: 24,
    });
    expect(r['bubble1/accept_button/text2']).toMatchObject({
        x: 23,
        y: 3,
        width: 65,
        height: 16,
        text: {
            textStyle: 'button_shiny_bold',
            size: 11,
            sharpness: 80,
            thickness: -15,
        },
    });
    expect(avatarMenuLayout.icons[8]).toMatchObject({ width: 16, height: 13 });
    expect(
        profileLayout.regions[
            'itemlist1/top/top_left/user_info/status/friendstatus/addasfriend_button'
        ],
    ).toMatchObject({
        tag: 'button',
        style: 3,
        x: 12,
        y: 0,
        width: 105,
        height: 23,
        text: { textStyle: 'button_shiny_regular' },
    });
});

it('retains the individual profile-list origins and spacing before captions auto-size', () => {
    const r = profileLayout.regions;
    expect(r['itemlist1/middle/rooms_button/itemlist_horizontal1']).toMatchObject({
        x: 2,
        width: 162,
        variables: { spacing: '6' },
    });
    expect(r['itemlist1/middle/badgeCountRegion/itemlist_horizontal1']).toMatchObject({
        x: 17,
        width: 127,
        variables: { spacing: '6' },
    });
    expect(
        r[
            'itemlist1/middle/badgeCountRegion/itemlist_horizontal1/itemlist_horizontal3'
        ],
    ).toMatchObject({ variables: { spacing: '2' } });
    expect(r['itemlist1/middle/levelRegion/itemlist_horizontal1']).toMatchObject({
        x: 19,
        width: 123,
        variables: { spacing: '6' },
    });
});
