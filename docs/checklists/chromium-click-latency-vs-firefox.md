# Chromium click latency vs Firefox

Done 2026-12-17.

**Summary.** His report: a click in any Chromium browser often takes almost a second, while Zen is instant. He named the case: the GitS collection, then the first film in the Up Next row.

- **The case reproduced in headless Chromium.** It took 688-830ms against Zen's 252-395ms.
- **Cause.** As each of the film page's ~12 `emby-scroller` rows attaches, its `reload()` (jellyfin-web) forces a style+layout. Between scrollers, `:has()` rules anchored on an ancestor and ending in a bare tag make Blink restyle every element of that tag. The result is ~3,960 elements restyled 12 times inside one task (~385ms).
- **The six rules.**
  - Three in Jellyfish `theme.css`, loaded from the CDN by `skinConfig.js`.
  - One in Jellyfin Enhanced's `discovery-styles.js`.
  - One in Media Bar Enhanced.
  - One of ours: `collectionSingleItem.css`.
- **Confirmed by A/B.** With all six removed, Chromium takes 336-411ms (frame 77ms), level with Zen. Removing them one at a time only moves the cost to the next rule.
- **Dead lead.** fetchPriority on card images made no difference.
- **Full write-up:** `docs/performance-investigation.md` §C8.
- **Not done:** any fix. That is a separate decision.

His ask, 2026-12-17: "please investigate the persorrmance differences between chromium and firefox. Ther are often times I press a button in chromium that takes almost a second to load, where firefox is instant"

- [x] #perf Time the same clicks (home → library → series → season → episode, back, home) click-to-drawn in headless Chromium and headless Zen on vault. 2026-12-17, 2320x1292, claude, Jellyfish, 3 rounds: Chromium as fast or faster everywhere (library→series 136-489ms vs Zen 114-488; →home 171-186 vs 319-514); nothing near 1s.
- (note) fetchPriority A/B (home cold images, on vs off): no effect (on 622/649ms, off 591/638/656).
- (note) His answer, 2026-12-17: "its any chromikum browser. try going from a collection, like the gits franchise, and clicking to the first movie in the up next bar".
- [x] #perf Trace the slow Chromium clicks. 2026-12-17: GitS collection → first film, 690-830ms on all 16 clicks, one ~385ms frame each. CPU profile + trace: each emby-scroller's attachedCallback → reload reads clientWidth/scrollWidth, forcing a restyle of ~3960 elements, 12 times in a row. Invalidation tracking names `:has()` rules ending in a bare tag.
- [x] #perf A/B the rules. 2026-12-17, 5 clicks each:
  - base: 688-750ms;
  - Jellyfin Enhanced rule removed: 690-725ms;
  - Jellyfish `> span` removed: 459-550ms;
  - both: 425-540ms;
  - all six: 336-411ms;
  - Zen: 252-395ms.
- [x] #perf Write up the findings. docs/performance-investigation.md §C8, 2026-12-17.
