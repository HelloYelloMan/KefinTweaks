# Jellyfish option: undimmed backdrop, dimmed text panels, shadowed text

Started 2026-12-15.

Goal: an optional Jellyfish include that shows an item page's backdrop / theme video undimmed, gives each text panel its own dim, and gives standalone text a drop shadow, so it stays readable.

His ask, 2026-12-15, after the theme video dimming fix (theme-video-dimming-on-jellyfish-and-default.md): "I honestly though it was supposed to look like that for jellyfish. would it be possible to have a skin option that leaves the background without the dum, but each text container has a dim, and each standaline text has a drop shadow?"

Scope (my reading; tell him): item pages only (series, season, movie, episode, collection, person), on both a backdrop image and a theme video. Home and library pages keep Jellyfish's own blurred, darkened backdrop. Off by default; the dimming fix stays the default.

- [x] Find what marks an item page, and survey the Jellyfish item page: text panels (backgrounds) and standalone text (not inside a panel)
- [x] Write skins/optional/Jellyfish/undimmedBackdrop.css and add it to Jellyfish's optionalIncludes in scripts/skinConfig.js
- [x] Test headless as claude with the option on: Nozoki Ana (theme video, white frames) and a backdrop series; readable over the brightest frames; option off unchanged
  Findings 2026-12-15: html.ef-detail-open (elegantfin-haspatch.js) marks a visible item page. Panels are .detailSectionContent and .itemDetailsGroup, both `background: var(--secondary-background-transparent) !important` (light tint rgba(236,241,250,.2) + blur); the option redefines that variable on them to the page colour at 62%. Jellyfish gives .sectionTitle its own text-shadow, so the shadow goes on the text elements, not just their boxes. Jellyfish draws the title, card captions and action icons in 70% white, which stayed grey smudges on white frames with any shadow; the option makes them solid (second caption line .85). Section-title links are .emby-button too; only .raised (Select Season) is excluded from shadows. Option key: Jellyfish--undimmedBackdrop.css. Checked on Nozoki Ana (white ED frames) and Himouto (bright theme video): panels, title, headings, captions and icons readable.
- [x] Commit, dry-run and run tools/deploy.py; check live (deployed 9460cbd 2026-12-15; live: option loads from vault, video layer gone, panels dark, title solid)
- [x] He turns it on (KefinTweaks skin options) and checks it -- not needed: option dropped 2026-12-15 (his words in the summary)
- [x] TEMPORARILY OFF for his comparison (his words 2026-12-15: "can you switch back to before all these changes for a moment, so I can compare?"): commit 7a70f2b put default-kefin.css, jellyfish-kefin.css and skinConfig.js back to cc159b8 and is deployed. Restore with `git revert 7a70f2b` + tools/deploy.py when he says.
- [x] Removed for good 2026-12-15: CSS file deleted from the repo and from vault (deploy never deletes); the 7a70f2b rollback is the kept state, not reverted.
