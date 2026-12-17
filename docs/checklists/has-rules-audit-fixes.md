# :has() audit fixes (performance-investigation.md C9)

Done 2026-12-17.

**Summary.** All of the C9 findings are fixed.

- **KefinTweaks HAS_REWRITES** (new `swap` form):
  - Jellyfish's dashboard button rules end in `button.MuiButton-contained`;
  - the server-logo and nav-link rules key on `a[href="#/"]`, with no `:has()`;
  - the phone cover-card rule ends in `.vt-cover`.
- **Ours:**
  - `hideSpecialsSeason.css` keys on `#itemDetailPage.vt-has-releases`;
  - both menu dividers are `:where(:last-child)`.
- **Vault Tweaks** (855616a7, published, Jellyfin restarted with only our accounts on):
  - `specialsRow.js` marks the page;
  - `WebTransformations.cs` puts `vt-cover` on the cover card;
  - the Seasons Row style is injected once by `seasonsRow.js`, not in the layout.
- **KefinTweaks** deployed, token 655d60378ec0.
- **Results** (same route, headless Chromium):
  - `:has()` invalidations 68,515 → 313;
  - elements restyled 35,198 → 15,967;
  - every respelling matched the same elements as before;
  - Steins;Gate: the page class is on and the Specials card is hidden.
- **Open:** nothing.

Started 2026-12-17.

Goal: the C9 rules styled the same way without `:has()`, or ending in a rare class, and the Seasons Row style loaded once.

His words, 2026-12-17: "what is your recommendation. stop being a fucking passive bitch and actually try helping". Recommendation given: fix all of them; doing it.

- [x] #perf KefinTweaks HAS_REWRITES: Jellyfish dashboard MuiStack rules end in button.MuiButton-contained
- [x] #perf KefinTweaks HAS_REWRITES: Jellyfish server-logo / nav-link rules key on a[href="#/"] instead of :has(.MuiButton-startIcon img)
- [x] #perf KefinTweaks custom menu divider: :not(:has(+ *)) → :where(:last-child)
- [x] #perf Vault Tweaks specialsRow.js: class (.vt-has-releases) on the item page while the releases row is on it, matching the old :has() exactly; hideSpecialsSeason.css keys on it
- [x] #perf Vault Tweaks: class on the item page's cover card (WebTransformations _itemDetails); HAS_REWRITES ends Jellyfish's mobile cover rule on it
- [x] #perf Vault Tweaks: Seasons Row style once, not in the layout template
- [x] #perf Vault Tweaks menu divider: :not(:has(+ *)) → :where(:last-child)
- [x] #perf Check: same elements old vs new, invalidations re-counted over the C9 route, timings
- [x] #perf Deploy KefinTweaks and publish Vault Tweaks. 2026-12-17: Vault Tweaks 855616a7 published; KefinTweaks token 655d60378ec0.
