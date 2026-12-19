# Infinite scroll on every library view

Started 2026-12-18. Done 2026-12-18.

**Summary.** Before this, infinite scroll built its own query from a table of tabs (Movies, Shows, Albums,
Songs). Every other view stopped at its first 100 rows, and the music views loaded the next rows by name
whatever the sort. His words, 2026-12-18, asked whether I had fixed one tab or done "a proper infinite scroll
that covers all libraries and their views": "Give it a go".

Now the bootstrap (kefinTweaks-plugin.js) records every paged item request the page makes: Items, Artists,
AlbumArtists, Persons, Studios, Genres, LiveTv/Channels. Infinite scroll (scripts/infiniteScroll.js
replayFor/replayRequest) asks for the next rows with the request behind the rows on screen, moving only
StartIndex, so the view's own endpoint, item type, sort, filters and letter carry on.
- The old built query stays as the fallback, for a page whose request came before the recorder ran.
- A random sort is not continued, because each request draws a new order.
- A new view, sort or letter starts fresh.
- Studio cards threw in the backdrop format and linked to a details page studios don't have; both are fixed
  in cardBuilder.js.

Checked live, headless as `claude`. Every view loaded to Jellyfin's total with no repeated rows:

| View | Rows loaded |
|---|---|
| Movies | 155 |
| Movies Studios | 241 |
| Anime Shows | 400+ |
| Anime Episodes | 400+, in their series order |
| Anime Studios | 269 |
| Albums | 216 |
| Album artists | 117 |
| Artists | 220 |
| Songs | 400+ |

Collections has 92 items, which fit on one page.

Not tested because there is no such library here: Books, Home videos, Music videos, Playlists, Live TV channels.
They run the same code.

- [x] #scroll Record the page's own item request and replay it for the next rows, on every modern library page.
      Done 2026-12-18 (fork commits "Infinite scroll continues every library view with the page's own request"
      and "A studio card draws without a backdrop list and opens the studio's list")
- [x] #scroll Check live: done 2026-12-18, see the summary
