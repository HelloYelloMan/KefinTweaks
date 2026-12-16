# Jellyfish: card picture corners match the card's outline

Started 2026-12-15.

Goal: on Jellyfish, a card's picture is rounded to the inner curve of its outline, with no gap at the corners.

His report, 2026-12-15, with a screenshot of a hovered poster's top-left corner: "The corners of cards arent the same radius as their outlines".

- [x] Measure: Shimoneta library card hovered. .cardScalable 20px radius with Jellyfish's 2px hover border (2px transparent when not hovered), so its opening curves at 18px; .cardPadder, .cardContent, .cardImageContainer and .cardOverlayContainer all at 20px (theme.css rounds every layer to --rounded-cards). An 8x crop shows a dark wedge between border and picture at the corner. Stock Jellyfish.
- [x] Fix in skins/jellyfish-kefin.css: layers inside a bordered .cardScalable (cardBox-bottompadded cards and Characters' split parts) rounded to calc(var(--rounded-cards) - 2px). Re-measured 18px; the 8x crop shows the picture meeting the border, no wedge.
- [x] Commit, dry-run and run tools/deploy.py; check live (deployed 2026-12-15)
- [ ] He checks it on his own browser
