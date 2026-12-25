# Back returns to the clicked item (infinite scroll) and expanded rows stay expanded

Started 2026-12-24.

Goal: Back to a library page rebuilds the infinite scroll down to the item that was clicked and puts it where it was; a Vault Tweaks row (Soundtracks, play order, collection Specials) keeps its grid/row toggle.

His words, 2026-12-24: "you dont need to keep the sort and filters. those stay regardless. you should have the infinite scroll just store the item that was clicked on, and when you go back, it reconstructs the infinite scroll to that item and puts you there"

- [ ] #perf infiniteScroll.js: on a card click in the library list, store the item (id, its index, its place on screen) for that history entry
- [ ] #perf infiniteScroll.js: on Back/Forward to that entry, load down to the item and scroll it to where it was
- [ ] #perf Vault Tweaks core.js drawRow: read the saved grid/row setting before drawing (as seriesEpisodes.js does)
- [ ] #perf Deploy KefinTweaks and publish Vault Tweaks
