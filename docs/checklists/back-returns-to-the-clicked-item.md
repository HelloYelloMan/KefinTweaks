# Back returns to the clicked item (infinite scroll) and expanded rows stay expanded

Done 2026-12-24.

**Summary.** Both are live.

- **Infinite scroll** (`scripts/infiniteScroll.js`, KefinTweaks token 10786b715cd0):
  - **Cause:** the modern library page is built afresh on Back, with its first page only.
  - **What it stores:** on a click in the library list, the clicked item's id and its place on screen, kept by the page's URL in session storage, last 10 pages.
  - **On Back or Forward:** `loadMore` runs until the item is there, then the page scrolls it to the same spot.
  - **Opening the library afresh** (a pushState) starts at the top, as before.
  - `history.state` is null on these pages, so the key is the URL plus a popstate flag.
  - **Measured live:** 500 rows rebuilt and placed to the pixel in ~0.9-1.0s; a fresh open gives 100 rows at y=0.
- **Vault Tweaks rows** (`core.js` drawRow, 566cca08, published, Jellyfin restarted):
  - **Cause:** KefinTweaks saved the grid/row toggle under the row's id, but nothing read it back.
  - **Fix:** drawRow now asks `loadSectionItemsLayout` first, as seriesEpisodes.js does.
  - **Covers:** the Soundtracks, play-order and collection Specials rows.
  - **Checked live:** the Cowboy Bebop Soundtracks row comes back in grid.
- **Open:** nothing.

Started 2026-12-24.

Goal: Back to a library page rebuilds the infinite scroll down to the item that was clicked and puts it where it was; a Vault Tweaks row (Soundtracks, play order, collection Specials) keeps its grid/row toggle.

His words, 2026-12-24: "you dont need to keep the sort and filters. those stay regardless. you should have the infinite scroll just store the item that was clicked on, and when you go back, it reconstructs the infinite scroll to that item and puts you there"

- [x] #perf infiniteScroll.js: on a card click in the library list, store the item (id, its place on screen) for that page
- [x] #perf infiniteScroll.js: on Back/Forward to that page, load down to the item and scroll it to where it was
- [x] #perf Vault Tweaks core.js drawRow: read the saved grid/row setting before drawing (as seriesEpisodes.js does)
- [x] #perf Deploy KefinTweaks and publish Vault Tweaks. 2026-12-24: KefinTweaks 10786b715cd0; Vault Tweaks 566cca08.
