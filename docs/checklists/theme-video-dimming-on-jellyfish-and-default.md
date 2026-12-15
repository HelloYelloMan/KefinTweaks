# Theme video dimming on the Jellyfish and Default skins

Started 2026-12-15.

Goal: on Jellyfish and Jellyfin Default, a series/movie page playing a Vault Tweaks theme video is as readable as one with a backdrop image.

His ask, 2026-12-15, with two screenshots of Nozoki Ana (88aabe821884f85a438199ade7832ac6; no backdrop image, theme video NozokiAna-ED1): "can you fix these types of style issues for jellyfish and jellyfins default skins?" The overview, tags, links and Creator/Studio/Genres sit on the video at full brightness; the ED's white art washes out the left side and its credits run through the text.

Cause (read, 2026-12-15): Vault Tweaks' themeMediaCastFix.js shows the video at body.firstChild and, as jellyfin-web does for its own theme video, adds transparentDocument + backgroundContainer-transparent and hides .backdropContainer while it shows. That removes the skin's backdrop scrim (stock: .backgroundContainer.withBackdrop opacity 0.86), so nothing dims the video. Abyss already has the fix in its sidecar (abyss-kefin.css: Abyss's backdrop filter on .kefin-theme-video). Skin-specific CSS belongs in the skin's sidecar (rule 2026-10-15).

- [x] Reproduce headless as claude: Nozoki Ana under Default and Jellyfish with the theme video playing, beside a series with a backdrop image and no theme video
- [x] Default: give the theme video Default's backdrop treatment in skins/default-kefin.css
- [x] Jellyfish: the same in skins/jellyfish-kefin.css, matched to how Jellyfish draws an item page's backdrop
- [x] Compare screenshots before/after on both skins; pseudo-fullscreen (watching the video) still undimmed
  Result 2026-12-15: both skins dim with the same layer, .backgroundContainer.withBackdrop at .86 (Default rgb(16,16,16), Jellyfish rgb(7,8,11), measured on the live page; Jellyfish's item backdrop is the global one too). Fix: a ::after on .kefin-theme-video-container in that colour (var(--jf-palette-background-default)) at .86, excluded in pseudo-fullscreen and the phone in-page variant. Computed layer matched the skin's own exactly; Nozoki Ana now reads like a backdrop page on both. Test account claude's theme videos were turned on (server setting themeMedia.videos) for the test and left on.
- [x] Commit, dry-run and run tools/deploy.py; check live (deployed 4cc3875 2026-12-15; live on both skins the layer over the video matched the skin's own scrim)
- [ ] He checks it on his own browser
- [x] TEMPORARILY OFF for his comparison (his words 2026-12-15: "can you switch back to before all these changes for a moment, so I can compare?"): commit 7a70f2b put default-kefin.css, jellyfish-kefin.css and skinConfig.js back to cc159b8 and is deployed. Restore with `git revert 7a70f2b` + tools/deploy.py when he says.
- [ ] FINDING 2026-12-15 (his question: No-Rin's video IS dimmed, only Nozoki Ana is not): jellyfin-web's index.html clears the page layer only as .backgroundContainer-transparent:not(.withBackdrop), so a series WITH backdrop images (No-Rin, 4) keeps its .86 layer over the theme video; only series with none (Nozoki Ana) play undimmed. My 4cc3875 ::after therefore dimmed backdrop series twice (No-Rin near black, screenshot checked); it was live 14:10 until the 7a70f2b rollback. Proposed fix (asked him, awaiting yes): Vault Tweaks marks <html> while its theme video shows; the sidecars restore the skin's layer only on .backgroundContainer-transparent:not(.withBackdrop) under that mark. The Jellyfish undimmed option is unaffected (it removes both layers).
- [x] 2026-12-15: the rollback (7a70f2b) is kept, not reverted: the 4cc3875 dimming double-dimmed backdrop series and he dropped the Jellyfish option. Live state = before today: backdrop series dimmed once by Jellyfin's layer; series with no backdrop image (Nozoki Ana) play their theme video undimmed.
- [ ] Decide: give series with NO backdrop image the skin's single dim while the theme video plays (Vault Tweaks marks <html>; sidecars restore the layer only on .backgroundContainer-transparent:not(.withBackdrop)). Asked him 2026-12-15.
