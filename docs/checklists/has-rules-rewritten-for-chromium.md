# :has() rules rewritten for Chromium

Done 2026-12-17.

**Summary.** The six `:has()` rules from performance-investigation.md §C8 made Chromium restyle the whole item page once per scroller as a page opened. Each one now ends in a class, or drops `:has()` altogether.

- **Ours:** `collectionSingleItem.css` names `h1.itemName` / `h1.parentName`.
- **Third-party rules** (Jellyfish, Jellyfin Enhanced, Media Bar Enhanced): rewritten in the browser by `HAS_REWRITES` in `skinManager.js`. The plugin files are untouched.
- **Result:** collection → first film went from 688-830ms to 308-419ms in headless Chromium.
- **Decision:** kept on his test.
- **Follow-up:** the wider audit (§C9) is in has-rules-audit-fixes.md.
- **To revert:** revert the commits and run `tools/deploy.py`.

Started 2026-12-17.

Goal: rewrite the six `:has()` rules from performance-investigation.md §C8 so each ends in a class, doing the same thing. That stops Chromium restyling the whole item page once per scroller. Ours in the file; Jellyfish, Jellyfin Enhanced and Media Bar Enhanced rewritten in the browser by KefinTweaks.

His decision, 2026-12-17: "id prefer the rewrite and then I test it and see if I want to keep it"

- [x] #perf Find, for each rule, a class the targeted elements always carry. 2026-12-17:
  - recording spans: span.recordingIcon, span.buttonText;
  - recording div: none, so it is dropped (vault has no Live TV tuners or channels);
  - JE paging wrapper: div.focuscontainer-x;
  - Media Bar: needs no :has() (focused container ⇒ no focused button);
  - ours: h1.itemName / h1.parentName;
  - MuiToolbar img: left alone (no class, ~12 invalidations).
- [x] #perf Rewrite ours: skins/optional/global/collectionSingleItem.css. 2026-12-17.
- [x] #perf Write the in-browser rewrite for the third-party rules. 2026-12-17: skinManager.js HAS_REWRITES. The Jellyfish theme link is loaded with CORS. Found on the way: the class must be on the compound itself (not in :where) and rare (all :has() rules share one invalidation set).
- [x] #perf Check each rule still applies where it should, then re-time GitS collection → first film. 2026-12-17:
  - same elements, old vs new, on fixtures from the real markup: ours 2=2, recording 4=4, JE 1=1 (one page) and 0=0 (more pages), Media Bar 0/2/0 = 0/2/0;
  - collection → first film 344-383ms, frame 77ms (was 688-830ms, frame ~385ms).
- [x] #perf Deploy for his test. 2026-12-17: 89493df, token 89493df43333. Live, headless: collection → first film 308-419ms, frame ~76ms; all four sheets respelled.
- [x] #perf His test in his Chromium browsers: keep or revert. 2026-12-17, his words: "Good. I think chromium feels a bit better." Kept.
