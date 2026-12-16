# Jellyfish: episode page cover art overlaps the episodes row

Started 2026-12-15.

Goal: on a Jellyfish episode page, the episode's picture never runs over the episodes row (or anything) below it.

His report, 2026-12-15, screenshot of Pokemon Chronicles S1 22. Christmas Night: "broken overlaping on pages like this." The large 4:3 episode picture on the left reaches down over the first cards of the episodes row.

- [x] Reproduce headless as claude on that episode under Jellyfish; find what sizes the picture (largerCoverArt.css option, Jellyfish, Poster Aspect) and why the row does not clear it
- [x] Fix (skin-specific: sidecar or the option file)
  Cause 2026-12-15: Jellyfish reserves min-height by card shape; 12 units under any .backdropCard, which fits 16:9 (10.3 units + offset) but not 4:3 (13.7). Stock Jellyfish has it too; the Larger cover art option (on for him) copies the same 12 in its bigger --jfk-poster-unit, so on windows under 1.98:1 (25vw picture) it showed. Reproduced at 2000x1250: picture bottom 978, content 975, row 982. Fix in jellyfish-kefin.css: .backdropCard with par-13x..par-16x gets min-height 15.3 * var(--jfk-poster-unit, var(--detail-unit)). One rule; a second copy in skinManager.js INLINE_INCLUDES was tried and dropped (the sidecar's outranked it in the wrong unit).
- [x] Test: that episode (content now ends 1009, picture 978, row 1016; screenshot fits). 16:9 (par-17x) and posters are outside the selector, so unchanged
- [x] Commit, dry-run and run tools/deploy.py; check live (deployed 2026-12-15; live at 2000x1250: picture ends 978, content 1009)
- [ ] He checks it on his own browser
