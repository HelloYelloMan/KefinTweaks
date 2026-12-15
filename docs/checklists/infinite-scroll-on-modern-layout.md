# Infinite scroll on Jellyfin 12's modern layout

Started 2026-12-14.

Goal: KefinTweaks' infinite scroll works on the modern (React) library pages of vault's Jellyfin 12.4, not only the legacy layout.

Background: commit e53e2f2 (2026-09-23) turned the script off on the modern layout because React owns the grid there and drops cards appended into it. That is why it "doesn't seem to work" (his report, 2026-12-14).
His ask, 2026-12-14: "Can you update infinite scroll to also work on the modern layout?"

Plan: leave React's grid alone. Rebuild React's query from the view settings it keeps in localStorage ("<view> - <libraryId>", as jellyfin-web 12.4's useFetchItems builds it), fetch the pages after React's, and add the cards to our own container right after React's grid. Clear it when those settings or React's grid change (sort, filter, letter, page).
First tried reading React's request off XHR/fetch wrappers (axios 12.4 keeps its own fetch: never saw it) and then resource timing (missed it in 2 of 3 runs after Next, which duplicated React's next page). Dropped both for the settings.
Scope: Series tab of TV libraries, Movies tab of movie libraries (what the legacy version covered); grid view only.

- [x] Inspect the live 12.4 modern library page headless (as `claude`): grid markup, the Items request URL, pagination controls
- [x] Write the modern-layout path in scripts/infiniteScroll.js
- [x] Test headless on vault (2026-12-14, as claude, file served over vault's copy): Anime 100 -> 400 cards no duplicates; React's Next clears ours and ours start at its page end; letter K clears; Movies 100+54 = all 154; cold reload same; unplayed + 2 genres + newest-first: our 100 = React's page 2 in order; legacy layout still appends into the grid. Blank console [exception] on every load is there without this change too.
- [x] Commit in the fork, dry-run and run tools/deploy.py (1aadaab + comment follow-up; deployed 6c1f91f 2026-12-14, live check as claude: 200 cards loaded after React's page, no duplicates)
- [x] Report to him; ask him to check on his own browser (2026-12-14)
- [x] His feedback 2026-12-14 on his screenshot: "that doesnt look very good" (React's last row half-full, The Odyssey alone, ours on a new row). Fixed: our cards now go into React's own grid after its cards and continue its last row; a MutationObserver puts them back at the end if React appends after them or drops them. Checked: same row, all 154 movies, no duplicates, cards survive React redrawing after a favourite toggle.
- [x] His report 2026-12-14: "the library pages are starting on the second page, so stoarting at item 101". Cause: jellyfin-web 12.4 saves StartIndex in the view settings, so a library reopens on the page Next last reached. Fixed: every visit to a library resets StartIndex to 0 (localStorage + the 'local-storage' event usehooks-ts listens for); Next within a visit still works. Checked: saved 101 opened on 1-100; Next went to 101-154; leaving and returning opened 1-100.
- [x] Deploy the two fixes and check live (a87e6d6, 2026-12-14: Anime saved at item 201 opened on 1-100; 200 cards continued the same row, no duplicates)
- [ ] He checks it on his own browser
