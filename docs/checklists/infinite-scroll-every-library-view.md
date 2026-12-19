# Infinite scroll on every library view

Started 2026-12-18.

Goal: infinite scroll works on every paged view of every library, with the view's own sort and filters, not
a list of tabs the fork keeps.

- (note) His words, 2026-12-18, asked whether I had fixed one tab or done "a proper infinite scroll that covers
  all libraries and their views": "Give it a go". Before this, only Movies, Shows, Albums and Songs scrolled.
- (note) Approach: the modern library page asks Jellyfin for each view's page itself (jellyfin-web
  hooks/useFetchItems.ts, a different endpoint per view: Items, Artists, AlbumArtists, Persons, Studios,
  LiveTv/Channels). The fork records that request and asks for the next page with the same URL, so the item
  type, sort, filters and letter are the view's own. The old per-tab query stays as the fallback.

- [ ] #scroll Record the page's own item request and replay it for the next rows, on every modern library page
- [ ] #scroll Check live: Movies, Shows, Episodes, Albums, Album artists, Artists, Songs, Collections, a sorted view
