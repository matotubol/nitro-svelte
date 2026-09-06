import { navigatorSearchHandler } from '../navigatorSearch.handler.svelte';

// The same effect lifetime NavigatorView gives the bridge, without mounting its DOM.
export const openNavigator = () => $effect.root(() => navigatorSearchHandler());
