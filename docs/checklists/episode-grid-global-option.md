# Episode grid: a global skin option that works

Started 2026-12-16. **Done 2026-12-16.**

Goal: a KefinTweaks global optional include that lays a season's episodes out as a grid of cards, on any skin.

His ask, 2026-12-16, with a Cowboy Bebop screenshot of CTalvio's Ultrachromic episodes_grid.css: "can you create a proper episode grid global skin option that actually works decently. The best of the two from CTalvio has issues: Shar right corners, not matching the thumbnail aspect ratio, icons that have a large gap between them and the epsiode text(and they should be right hand)."

- [x] Read the season page's episode list markup (jellyfin-web 12.4 listview) under Jellyfish and Default
- [x] Write skins/optional/global/episodeGrid.css: thumbnail at its own aspect ratio with every corner rounded, the buttons right-aligned straight under the text, columns by width
- [x] Add it to globalOptionalIncludes in scripts/skinConfig.js
- [x] Vault Tweaks Poster Aspect writes par-NNN on list images too (listview chunk 6940), so the thumbnail can take the episode's own ratio
- [x] Commit, dry-run and deploy (KefinTweaks deploy; Vault Tweaks publish restarts Jellyfin once), 2026-12-16
