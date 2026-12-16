# Jellyfish: episode page cover art overlaps the episodes row

Started 2026-12-15.

Goal: on a Jellyfish episode page, the episode's picture never runs over the episodes row (or anything) below it.

His report, 2026-12-15, screenshot of Pokemon Chronicles S1 22. Christmas Night: "broken overlaping on pages like this." The large 4:3 episode picture on the left reaches down over the first cards of the episodes row.

- [ ] Reproduce headless as claude on that episode under Jellyfish; find what sizes the picture (largerCoverArt.css option, Jellyfish, Poster Aspect) and why the row does not clear it
- [ ] Fix (skin-specific: sidecar or the option file)
- [ ] Test: that episode, a 16:9 episode, a movie and a series page unchanged
- [ ] Commit, dry-run and run tools/deploy.py; check live
- [ ] He checks it on his own browser
