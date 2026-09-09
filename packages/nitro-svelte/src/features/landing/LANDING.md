# Landing view port

Players see the hotel outside rooms, browse server articles and open rooms or catalog
pages. The Habbo toolbar button calls Room's existing leave action; the server's close
response returns the screen. Door prompts and feature windows remain above it.

Source: `C:/Users/mato/Desktop/habbo-decomp/out/scripts/scripts/com/sulake/habbo/friendbar/landingview`.
The default dynamic layout and widget grid XML supply background anchors, six slots,
500/250-pixel pane defaults and 10–60/50-pixel spacing. CSS adapts narrow screens.
`PromoArticleWidget.as` supplies ten disks, manual navigation, a 500ms fade and a
ten-minute refresh cache. The landingview parser and `§_-W1l§/§_-fy§.as` supply
the article wire fields. Headers remain incoming 1655 / outgoing 2649.

Landing owns articles and selection, connection-scoped and retained through room
visits. Session handlers stay mounted in rooms; reconnect clears the cache. No
article content is invented when the server returns an empty list. Text renders as
text; external article links accept HTTP(S). Internal catalog/open, navigator/open
and navigator/goto links use existing domain actions. Unsupported links have no CTA.

Supported slots: promoarticle, catalogpromo, catalogpromosmall, avatarimage and a
Nitro welcome fallback. Explicit empty slot strings hide a slot. Slots 1 and 6 are
header and bottom-left; 2/4 and 3/5 form columns. Original landing.view background,
pane width, separator, title and catalog promotion config keys are supported.
Image URIs expand ${image.library.url}; catalog text supports target-specific keys.

The decompile references externally hosted art. Bundled defaults are copied from
the existing local Nitro web/images/reception collection (US.png, US_right.png,
drape.png), configurable through nitro-config.json. These are existing reception
artwork, not embedded images from the supplied SWF.

This ports the default landing shell, not every campaign feature: community goals,
quests, rare countdowns, arbitrary generic/container widgets, moving backgrounds,
timed background scheduling and alternate reception XML layouts remain unported.
Unrecognized widget types render nothing. Those require their own domain behavior.

Verification: landing tests cover real wire decoding/registration, refresh and return
to hotel, reconnect, shrinking article lists and destinations. The standalone
scripts/reviews/landing.html fixture exercises presentation without a login.
Live article delivery still requires server support for GetPromoArticles.
