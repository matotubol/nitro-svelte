import { expect, it } from 'vitest';
import { resizedLayoutPosition } from '#base/ui/layout/layout';
import { groupLayouts } from '../groupLayouts.generated';

const fields = groupLayouts.group.regions;

it('keeps resized membership counts at the XML label midpoint, including wider translations', () => {
    for (const field of [
        fields['members_region/members_txt'],
        fields['pending_members_region/pending_members_txt'],
    ]) {
        expect(resizedLayoutPosition(field, 54, 15)).toEqual({ x: 20, y: 0 });
        expect(resizedLayoutPosition(field, 109, 21)).toEqual({ x: -7, y: 0 });
    }
});

it('anchors management links on both axes and keeps homeroom and forum links at their left edge', () => {
    for (const field of [
        fields['manage_guild_region/manage_guild_link'],
        fields['delete_guild_region/delete_guild_link'],
    ]) {
        expect(resizedLayoutPosition(field, 43, 15)).toEqual({ x: 20, y: 1 });
        expect(resizedLayoutPosition(field, 108, 21)).toEqual({ x: -12, y: -2 });
    }
    expect(
        resizedLayoutPosition(
            fields['group_room_link_region/group_room_link'],
            130,
            19,
        ),
    ).toEqual({ x: 0, y: 0 });
    expect(
        resizedLayoutPosition(
            fields['show_forum_link_region/show_forum_link'],
            145,
            21,
        ),
    ).toEqual({ x: 0, y: 2 });
});
