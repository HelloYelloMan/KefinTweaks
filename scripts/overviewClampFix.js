// Show More Fix
//
// jellyfin-web (itemDetails renderOverview) decides once, as it draws a
// description, whether it needs Show more: the button shows if the clamped text
// hides more than 2px. It never decides again. When the page is drawn before
// the skin's web font has loaded, the text is measured in the fallback font --
// Jellyfish's Quicksand sets wider, so My Teen Romantic Comedy SNAFU measured
// 6 lines (fits, no button) and was 7 once the font arrived, its last line cut
// off with nothing to open it. A narrower window does the same.
//
// This makes the decision again whenever it can change: when the text or the
// clamp changes, when the description's box changes size, and when a font
// finishes loading. Only while the text is clamped; expanded, the button is
// Show less and stays. The click handler is jellyfin-web's own, bound whether
// or not it showed the button, so showing it is all that is needed.

(function () {
    'use strict';

    const CLAMP = 'detail-clamp-text';
    const watched = new WeakSet();
    let resizeObserver = null;

    function decide(overview) {
        if (!overview.classList.contains(CLAMP)) return;
        // Not laid out (a hidden page, or .hide): nothing to measure.
        if (!overview.getClientRects().length) return;
        const button = overview.parentElement && overview.parentElement.querySelector('.overview-expand');
        if (!button) return;
        const hides = Math.abs(overview.scrollHeight - overview.offsetHeight) > 2;
        if (button.classList.contains('hide') === hides) button.classList.toggle('hide', !hides);
    }

    function watch(overview) {
        if (watched.has(overview)) return;
        watched.add(overview);
        new MutationObserver(() => decide(overview))
            .observe(overview, { attributes: true, attributeFilter: ['class'], childList: true });
        if (resizeObserver) resizeObserver.observe(overview);
        decide(overview);
    }

    function scan(root) {
        (root || document).querySelectorAll('.overview').forEach(watch);
    }

    // Every trigger also picks up descriptions not watched yet: this can start
    // before the item page exists, and after its viewshow has fired.
    function decideAll() {
        scan(document);
        document.querySelectorAll('.overview.' + CLAMP).forEach(decide);
    }

    if (typeof ResizeObserver === 'function') {
        resizeObserver = new ResizeObserver((entries) => entries.forEach((e) => decide(e.target)));
    }

    // viewshow bubbles from each page as it is shown (viewManager dispatchViewEvent).
    document.addEventListener('viewshow', decideAll);
    window.addEventListener('resize', decideAll, { passive: true });
    if (document.fonts) {
        document.fonts.addEventListener('loadingdone', decideAll);
        document.fonts.ready.then(decideAll);
    }
    decideAll();
})();
