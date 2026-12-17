# :has() audit fixes (performance-investigation.md C9)

Started 2026-12-17.

Goal: the C9 rules styled the same way without `:has()`, or ending in a rare class, and the Seasons Row style loaded once.

His words, 2026-12-17: "what is your recommendation. stop being a fucking passive bitch and actually try helping". Recommendation given: fix all of them; doing it.

- [ ] #perf KefinTweaks HAS_REWRITES: Jellyfish dashboard MuiStack rules end in button.MuiButton-contained
- [ ] #perf KefinTweaks HAS_REWRITES: Jellyfish server-logo / nav-link rules key on a[href="#/"] instead of :has(.MuiButton-startIcon img)
- [ ] #perf KefinTweaks custom menu divider: :not(:has(+ *)) → :where(:last-child)
- [ ] #perf Vault Tweaks specialsRow.js: class on the seasons section while the releases row is in it; hideSpecialsSeason.css keys on it
- [ ] #perf Vault Tweaks: class on the item page's cover card (WebTransformations _itemDetails); HAS_REWRITES ends Jellyfish's mobile cover rule on it
- [ ] #perf Vault Tweaks: Seasons Row style once, not in the layout template
- [ ] #perf Vault Tweaks menu divider: :not(:has(+ *)) → :where(:last-child)
- [ ] #perf Check: same elements old vs new, invalidations re-counted over the C9 route, timings
- [ ] #perf Deploy KefinTweaks and publish Vault Tweaks
