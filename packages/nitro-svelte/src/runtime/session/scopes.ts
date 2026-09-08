import { Scope } from '#base/lib/Scope';

export const appScope = new Scope('app');
export const connectionScope = new Scope('connection', appScope);
export const roomScope = new Scope('room', connectionScope);
