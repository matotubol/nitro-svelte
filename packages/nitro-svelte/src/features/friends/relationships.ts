import { MessengerFriendRelationType } from '@nitrodevco/nitro-packets';

// RelationshipStatusInfo identifies these rows by type, independently of wire order.
export const relationshipKinds = [
    { name: 'heart', type: MessengerFriendRelationType.One },
    { name: 'smile', type: MessengerFriendRelationType.Two },
    { name: 'bobba', type: MessengerFriendRelationType.Three },
] as const;
