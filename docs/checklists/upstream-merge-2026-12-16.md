# Upstream merge, December 2026

Started 2026-12-16. **Done 2026-12-16.**

Summary: upstream moved its development from experimental to main on 2026-10-18; the fork now follows main (his decision, 2026-12-16) and origin/experimental stays frozen at 90d3481 as a backup. Merged upstream main b1328ce (76 commits) into vault (22df78b), 18 conflicting files. Following his rule ("go with upstreams solutions to problems we have, except it they deviate greatly in functionality"), upstream's versions replaced ours for infinite scroll on the modern layout, merged-section sort/limit, the Latest bare-array fix, the asset-on-page check, the media bar watchlist button, the series row styles and NeutralFin's media bar offset; ElegantFin's Modern-layout patch is upstream's entry, still pinned, on and loaded last. Ours kept where upstream's is missing or worse: breadcrumbs below the toolbar (upstream's wrap moves the first line), seasons always from the server, the local ElegantFin copy, newest-first Latest rows, no dedupe and server order in episode lists, Minimum Items, parent poster ratios, Ecchi exclusion (now also on the merged path). Testing found three faults, fixed in 63d6295: an "Update Available!" badge on our self-hosted root, item pages wider than the window from upstream's row bleed (clipped at the page), and a deleted empty ElegantFin sheet still referenced. Pushed (origin/vault 4a25040, origin/main = upstream b1328ce) and deployed; live checks matched. docs/upstream-sync.md now follows main. Footprint vs upstream: 99 files +10,580/-452 (was 100, +10,996/-471). Open for him: the series episodes row now runs to the screen edge on Jellyfish (upstream's change).

Goal: bring upstream KefinTweaks' work since the 2026-10-18 merge into `vault`, per docs/upstream-sync.md.

His ask, 2026-12-16: "I think it's time again to update our kefin fork".

Findings (2026-12-16):
- upstream/experimental (90d3481, 2026-10-18) is already in `vault`; nothing new there. Upstream last pushed 2026-10-25.
- upstream/main (b1328ce, 2026-10-25) is experimental plus 76 commits, 43 files, +3,952/-1,030. Notable: infinite scroll on the modern Display Mode (2ad3886, 0cd35f5; overlaps our own fix, directive 2), hamburger menu on any version in Modern mode, Series Episodes styles, missing Jellyfish optional modules, multi-query section fixes, MediaBar/MediaBar Enhanced watchlist styles, home section pref fixes, a Live TV recording-controls module.
- origin/vault has one commit local `vault` lacks: 75fa05b (2026-11-04, cache-token probes skip files on another origin). Local `vault` has 57 commits not on origin.
- docs/upstream-sync.md merges upstream/experimental only.

- (note) Upstream moved to main on 2026-10-18 (3f67790 "Merge Experimental branch into main... finally!"); every later commit is on main, experimental has not moved since.
- [x] #kefin Track upstream/main from now on. His words 2026-12-16: "we should switch to main and update to main then." / "I prefer to go with upstreams solutions to problems we have, except it they deviate greatly in functionality." / "You may do this, leaving the experimental branch as a backup" (origin/experimental stays where it is)
- [x] #kefin docs/upstream-sync.md: follow main, experimental kept as a frozen backup; his two preference quotes added to directive 2 (2026-12-16)
- [x] #kefin Merge origin/vault's 75fa05b into local vault (3182d66, clean; local backup branch backup/pre-main-merge-20261216)
- [x] #kefin Merge upstream/main, resolve conflicts (22df78b, local): 18 files, 34 hunks; what was adopted, kept and combined is in the commit message. Footprint vs upstream: 100 files +10,996/-471 before, 99 files +10,580/-452 after
- (note) His words 2026-12-16, mid-merge: "Also they and learn from how upstream does things we've solved, but better"
- [x] #kefin Test the merge headless before pushing (2026-12-16, claude, Chromium, all 41 merged files served over vault's): home rows and merged-row order identical; infinite scroll Anime 100->400 and Movies 155/155, no duplicates (same as ours); Evangelion order E24, Death, Rebirth, E25 identical; Monogatari row; header/breadcrumbs identical; Episode Grid identical; config page and upstream's Infinite Scroll settings open; ElegantFin includes; phone width identical. Found and fixed (63d6295): "Update Available!" badge on a self-hosted root, item page 19px wider than the window (upstream's row bleed), a deleted empty ElegantFin sheet still referenced.
- (note) Once in 7 runs a library opened a second time showed 0 cards under the test overrides; never reproduced in 6 more. Recheck live after deploy.
- [x] #kefin Verify (node --check, tests 2/2, loader entries, no markers, no secrets), push origin vault (75fa05b..4a25040; origin/main already b1328ce; experimental left at 90d3481), deploy (token 4a25040efac2), live recheck: second-visit library 3/3, Evangelion order, page width, home rows, badge
