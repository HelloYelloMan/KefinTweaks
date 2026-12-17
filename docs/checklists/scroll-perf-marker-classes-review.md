# Review: scroll performance, stylesheet marker classes, kefin-blink

**Done 2026-12-17.**

Summary: reviewed and accepted by the KefinTweaks session, committed and deployed to vault. Checked against vault (headless Chromium as claude, Jellyfish, 1600x1000), the server's files vs this tree's four files served over them: every computed style of a season page's episode grid (117 elements, Evangelion S1) the same, bar the "Ends at" clock ticking between runs; the 4:3 rule the same on two Evangelion episode pages (par-133, min-height 334px) and on six poster pages; marker classes right (vt-lucide, jf-enhanced, jf-slideshow, jf-indicators, episode-grid; no jf-lite) plus kefin-blink; Lucide filter on 0 of 1188 library buttons at rest (server: 1188), 5 on the hovered card, kept at overlay opacity 0.004, 0 after the fade. One correction: episodeGrid.css's comment said "same weight", but the item and content rules are two classes lighter; the comment now says so (no visible effect). The open questions below were not asked for and stay as notes; one data point added to the first.

Started 2026-12-16 by the jellyfin-next session (Jellyfin Next app repo,
~/Projects/jellyfin-next/jellyfin-next). Handed to a KefinTweaks session
2026-12-17 for review and acceptance.

**Goal:** review the uncommitted changes in this working tree, then commit
and deploy them to vault in the usual way.

Robert, 2026-12-17: "after you are done, send it to the kefin tweaks agent to
review and accept properly".

## The changes (uncommitted in this tree)

- `skins/jellyfish-kefin.css`
  - The 20 `html:has(link[...])` / `html:not(:has(link[...]))` gates are now
    `html.kefin-css-*` classes.
  - The 4:3 item-page rule matches `.par-130`..`.par-169` instead of
    `[class*="par-13"]` etc.
  - The Lucide icons filter, `url(#vt-lucide-outline)` plus two
    drop-shadows, applies only on a card whose overlay shows (hovered or
    focused, or a card that isn't hoverable). It is kept 0.2 s through the
    overlay's fade-out with a discrete transition. Each button kind keeps its
    own transition: MUI's `background-color .15s`, and the watchlist
    button's `all .2s`.
- `skins/optional/global/episodeGrid.css`
  - 17 `:has()` rules reduced to 1, on the list itself.
  - The other rules are anchored on `.vertical-list > .listItem.listItem-largeImage`,
    at the same specificity.
- `scripts/skinManager.js`
  - Sets the marker classes (CSS_MARKERS / syncCssMarkers).
  - A MutationObserver watches `<head>`, `<body>`'s direct children and body
    links' href. Skin links are children of `<body>`, after `#cssTheme`;
    Vault Tweaks' links are in `<head>`.
- `scripts/utils.js`: sets `html.kefin-blink` / `window.KefinTweaksIsBlink`,
  as `injector.js` does.
- `docs/performance-mode.md`: entry added, and the kefin-blink row updated.

## What was measured

Setup: the Anime library page in a Jellyfin Next test window (1440x2560 at
120 Hz, DP-2), 80 wheel events of 100px over 9 s, two runs per side.
`tools/harness.py` in the app repo. The app's `devKefinDir` serves this tree
in place of vault's `/web/KefinTweaks/`.

- 2026-12-16
  - Server: 538-590 frames, 28-32 over 100 ms, p95 108 ms, 3.3-3.8 s in long
    animation frames.
  - This tree: 854-856 frames, 1 over 100 ms, p95 25 ms, 0.35 s.
- Lucide filter on all 500 overlay buttons: about 1 s of long frames (SVG
  filter alone 1.2 s; shadows alone cost GPU frames, p95 42 ms). Hover-only:
  0.42 s.
- Screenshots of a season page (episode grid), a 4:3 episode page and a
  hovered card match the server's.
- 2026-12-17 checks in the page:
  - Marker classes are right at load. Removing episodeGrid.css's link from
    `<body>` drops its class, and re-adding the link restores it.
  - 5 of 500 buttons are filtered while a card is hovered. The filter is still
    on at overlay opacity 0.59 and gone after the fade.

## Open questions (notes, not taken up)

- (note) The rest of 12-16's server cost is unexplained. On 2026-12-17 the unchanged server measured 0.47 s by itself (863 frames); the Lucide `:has()` gate had gone stale (matched when queried, no button filtered; forcing it back cost 1.2-1.4 s, not 3.5 s) and the live injector.js path had run (kefin-blink set), where 12-16 took the attached-bake path. Suspect: the two paths load different script sets (`jellyfin-12-upgrade.md` #4: the baked plan keeps 10.11's backdropLeakFix, dashboardButtonFix, itemDetailsCollections and omits hamburgerMenu).
- (note) 2026-12-17, KefinTweaks session's review run: the server took the bake path (`KefinTweaksIsBlink` undefined, no kefin-blink) and its Lucide gate was *not* stale: all 1188 overlay buttons on the Anime library had the filter. So the stale gate is not tied to one path.
- (note) Which installer path runs is not stable: 12-16 bake, 12-17 (jellyfin-next) live injector, 12-17 (review) bake, same public.js. Open question: why `kefinTweaks-plugin.js` `checkAndLoadInjector` takes a different path between loads (`KefinTweaksScriptsPreloaded`, tip sync).
- (note) The 12-16 :has() trace finding may be overstated: on 12-17 the server, with all its gates, scrolled about as well as this tree. The classes are right for correctness (the stale gate), but don't credit them with the whole 3.3 s.

## Steps

- [x] Review the diff (2026-12-17, KefinTweaks session; findings in the summary)
- [x] Commit
- [x] Deploy to vault (tools/deploy.py)
- [x] The app's `devKefinDir` was already removed (2026-12-17, Robert's ask),
      so Jellyfin Next uses vault's files; it sees these changes once deployed
