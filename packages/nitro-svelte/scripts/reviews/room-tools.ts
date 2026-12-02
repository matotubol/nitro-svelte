import '../../src/index.css';
import { mountReview } from './mountReview.svelte';
import { i18n } from '../../src/runtime/localization/i18n.state.svelte';
import Review from './RoomToolsReview.svelte';

i18n.merge({
    'navigator.roomsettings.moderation.header':
        'Kies de instellingen voor modereren van deze kamer:',
    'navigator.roomsettings.moderation.mute.header': 'Kan spreekverbod geven:',
    'navigator.roomsettings.moderation.kick.header': 'Kan wegsturen:',
    'navigator.roomsettings.moderation.ban.header': 'Kan ban geven:',
    'navigator.roomsettings.moderation.none': 'Niemand',
    'navigator.roomsettings.moderation.rights': 'Gebruikers met rechten',
    'navigator.roomsettings.moderation.all': 'Iedereen',
    'navigator.roomsettings.moderation.banned.users': "Habbo's met ban",
    'navigator.roomsettings.moderation.unban': 'Ban opheffen',
    'room.zoom.text': 'Zoom niveau: %zoom_level%',
    'room.settings.button.text': 'Instellingen',
    'room.chathistory.button.text': 'Chat historie',
    'navigator.embed.caption': 'Kamerlink',
});
mountReview(Review, { target: document.getElementById('root')! });
