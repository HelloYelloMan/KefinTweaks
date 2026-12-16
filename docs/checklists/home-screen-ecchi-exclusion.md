# Home screen: no Ecchi discovery rows, no Ecchi titles in seasonal rows

Started 2026-12-15.

Goal: KefinTweaks' home screen never picks Ecchi for a genre discovery row, and seasonal rows (Christmas Episodes and the like) leave out Ecchi films, series and episodes of Ecchi series.

His words, 2026-12-15: "Id like to prevent ecchi genre discovery sections from appearing / id also like for ecchi epsisodes appearing in sections like the currently shown 'christmas epsiodes' section." Read as: keep them out of those sections too.

Findings (2026-12-15, vault):
- Ecchi is a genre on 234 series and 14 films; episodes carry no genres at all (0 of 66 "christmas" episodes), so an episode is Ecchi through its SeriesId. 11 of the 66 Christmas episodes are from Ecchi series (Kampfer, Kiss x Sis, MM!, Panty & Stocking, ...).
- Jellyfin 12.4's /Items has no exclude-genre filter; the filtering is client-side.
- sectionHelper.js picks a discovery genre in one place (discoveryType 'Genre', both "{Genre} Shows/Movies" and "Top Rated {Genre}"), and every query section's items pass through finish().

- [x] DISCOVERY_SETTINGS.excludedGenres (default ["Ecchi"]) in homeScreenConfig2.js
- [x] Genre discovery picker skips excluded genres (sectionHelper pickDiscoverySource, by name, case-insensitive)
- [x] Seasonal sections drop titles in an excluded genre and episodes of such series; the query overfetches so the row keeps its length
  The filter runs first in postProcess, before cardBuilder.postProcessItems cuts the row to its Limit (a first version filtered in finish(), after the cut, and the row lost its ecchi cards from 20: 10 left). Excluded ids: one /Items?Genres=Ecchi&IncludeItemTypes=Series,Movie per user and genre list (248). Single-query seasonal rows fetch 2x Limit.
- [x] Test headless as claude, fresh profile: Christmas Episodes 0 ecchi in 3 runs, 15-16 cards (live code: 15-16 cards with 3-4 ecchi; the 20 is cut by cardBuilder's ProviderIds dedupe in both). Genre rows: with every genre but Comedy excluded (Ecchi among them), only "Comedy Series" was drawn in 2 runs, the other genre slots empty.
- [x] Commit, dry-run and run tools/deploy.py; check live (deployed 2026-12-15)
- [ ] He checks it on his own browser
