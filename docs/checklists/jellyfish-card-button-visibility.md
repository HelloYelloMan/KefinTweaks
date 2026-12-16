# Jellyfish: card overlay buttons visible on light art

Started 2026-12-15.

Goal: on Jellyfish, a card's overlay buttons (watchlist, watched, favourite, more) stay visible over light card art.

His report, 2026-12-15, with two screenshots (I'm Dating a Dark Summoner S1:E11 episode card on pink art; Science Fell in Love poster card on white art): "Card buttons can be nearly to completely invisible becasue jellyfish doesnt dim a card or had shadows for these buttons. can you check if this is due to some change we have done? or is it just default jellyfish? either way, id like a fix. maybe a soft drop shadow for the icons?"

- [x] Find the cause: our changes (jellyfish-kefin.css card hover fixes, cardBuilder, Vault Tweaks) or stock Jellyfish
  Stock Jellyfish (2026-12-15): theme.css "Hover Color for Movie Card Overlays" sets the overlay to var(--secondary-background-transparent), a light rgba(236,241,250,.2), in place of jellyfin-web's black .5 dim; its "dimming overlay" ::before is z-index -1, behind the picture. Our sidecar rule only keeps that same tint through the fade-out (Jellyfish now does this too).
- [x] Fix in skins/jellyfish-kefin.css: a soft drop shadow on the overlay button icons (his suggestion)
- [x] Test headless as claude on light art: a KefinTweaks home-row card and a native card (library grid / item page), hovered
  Rule: .cardOverlayContainer button > :is(.material-icons, .MuiSvgIcon-root) { filter: drop-shadow(0 1px 2px rgba(0,0,0,.65)) drop-shadow(0 0 5px rgba(0,0,0,.4)) }. Science Fell in Love (React library card, white art): icons invisible before, all five visible after. Eromanga Sensei episode (KefinTweaks home card, mid-tone): visible before, slightly crisper after.
- [x] Commit, dry-run and run tools/deploy.py; check live (deployed 2026-12-15; live: the filter applies to the Science Fell in Love card icons)
- [ ] He checks it on his own browser
- [x] Shadow not enough on busy high-contrast covers (his screenshot 2026-12-15: Shimoneta). Options given; his choice 2026-12-15: "an on hover dark fade along the bottom. lets try that". Build in jellyfish-kefin.css, test on Shimoneta + Science Fell in Love + a landscape episode card, deploy
  Built 2026-12-15: .cardOverlayContainer::before, z-index -1 in the overlay's stacking context, linear-gradient black .7 -> .45 at 2.6em -> clear at 5.5em, fades with the overlay. Checked hovered: Shimoneta (icons lost before, readable after), Science Fell in Love, Eromanga Sensei episode card. Deployed.
- [x] The bottom fade was not liked; his words 2026-12-15: "I dont really like it. lets try try just wider and slightly darker icon shadows". Fade removed; icon shadow now drop-shadow(0 1px 3px .75) drop-shadow(0 0 9px .55) (was 1px 2px .65 / 0 5px .4).
- [x] Too small a step; his words 2026-12-15: "you didnt do waht I asked with the icons. I asked for a darker and wider shadow and you barely did anything". Now three layers: drop-shadow(0 0 2px .95) drop-shadow(0 1px 6px .85) drop-shadow(0 0 16px .75). Checked hovered on Shimoneta and Science Fell in Love: each icon sits in a dark halo. Deployed.
- [x] His question 2026-12-15: "I think upstream jellyfish ahas a blur effect that is supposed to happen. can you chekc and report". Finding: theme.css (e10261a, 2026-12-08, and every earlier version of the overlay rule) has no hover blur; only a selected multi-select card is blurred. The blur is in n00bcodr's misc.css, the author's personal extras file (it also hides the favourites tab): .cardOverlayContainer:hover backdrop-filter blur(2px), 5px while a button is hovered. Our skinConfig does not offer misc.css. Reported to him.
