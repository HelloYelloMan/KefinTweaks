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
// It also cut text that fitted: the Show more row is taller than two lines, so
// Pokemon's 8 lines, clamped to 6 with the button under them, took more room
// than all 8 without it. A description is shown whole, without the button,
// whenever that ends no lower than the clamped text with the button does.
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

    // Where what comes after the Show more row starts: the next shown element's
    // top, or the bottom of the box holding the description.
    function edgeAfter(controls) {
        for (let n = controls.nextElementSibling; n; n = n.nextElementSibling) {
            if (n.getClientRects().length) return n.getBoundingClientRect().top;
        }
        return controls.parentElement.getBoundingClientRect().bottom;
    }

    function decide(overview) {
        if (!overview.classList.contains(CLAMP)) return;
        // Not laid out (a hidden page, or .hide): nothing to measure.
        if (!overview.getClientRects().length) return;
        const button = overview.parentElement && overview.parentElement.querySelector('.overview-expand');
        if (!button) return;
        const controls = button.closest('.overview-controls') || button.parentElement;

        overview.style.removeProperty('-webkit-line-clamp');
        if (Math.abs(overview.scrollHeight - overview.offsetHeight) <= 2) {
            button.classList.add('hide');
            return;
        }
        // Clamped with the button, against whole without it. All of this runs
        // before the frame is drawn, so only the final state is ever seen.
        button.classList.remove('hide');
        const clamped = edgeAfter(controls);
        button.classList.add('hide');
        overview.style.setProperty('-webkit-line-clamp', 'none');
        if (edgeAfter(controls) <= clamped + 1) return;
        overview.style.removeProperty('-webkit-line-clamp');
        button.classList.remove('hide');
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
