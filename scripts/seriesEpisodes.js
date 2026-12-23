// KefinTweaks Series Episodes
// Displays episodes directly on series page with season selection
// Requires: cardBuilder.js, utils.js modules to be loaded before this script

(function() {
    'use strict';

    const LOG = (...args) => console.log('[KefinTweaks SeriesEpisodes]', ...args);
    const WARN = (...args) => console.warn('[KefinTweaks SeriesEpisodes]', ...args);
    const ERR = (...args) => console.error('[KefinTweaks SeriesEpisodes]', ...args);

    const EPISODES_CACHE_TTL = 60000;

    const episodeHookStateByHost = new WeakMap();

    /* The seasons are hidden (seriesEpisodes.css) while a series page waits
     * for its episodes row. jellyfin-web draws the seasons first, and this
     * script adds the row only once they are drawn, so for a moment they sat
     * where no row had pushed them yet: in Jellyfish, in the column under the
     * details box, before jumping full width under the poster (My-OTOME at
     * 3072px: 170ms in the column). Hidden, they first show where they stay.
     *
     * A count, not a flag: handlers run two or three times per navigation,
     * and a later run can stop early ("already rendered") while the first is
     * still drawing the row. Each run takes the class back off when it ends,
     * however it ends; the timer is for a run that never does (a request that
     * hangs), so the seasons are never hidden for good. On the root, because
     * a handler can run before the new page is the visible one. */
    const PENDING_CLASS = 'kt-series-episodes-pending';
    let pendingRuns = 0;

    function markEpisodesPending() {
        pendingRuns++;
        document.documentElement.classList.add(PENDING_CLASS);
        let done = false;
        const end = () => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            pendingRuns--;
            if (pendingRuns <= 0) {
                pendingRuns = 0;
                document.documentElement.classList.remove(PENDING_CLASS);
            }
        };
        const timer = setTimeout(end, 8000);
        return end;
    }

    function getEpisodesMount(host) {
        return host?.querySelector('.series-episodes-mount');
    }

    function setEpisodeHookState(host, state) {
        if (host) episodeHookStateByHost.set(host, state);
    }

    function getEpisodeHookState(host) {
        return host ? episodeHookStateByHost.get(host) : null;
    }

    function findTargetEpisodeCard(scrollerContainer, targetEpisodeNumber) {
        if (!scrollerContainer || !targetEpisodeNumber) return null;

        const itemsContainer = scrollerContainer.querySelector('.itemsContainer');
        if (!itemsContainer) return null;

        if (targetEpisodeNumber.id) {
            const byId = itemsContainer.querySelector(`.card[data-id="${targetEpisodeNumber.id}"]`);
            if (byId && !byId.hasAttribute('data-skeleton') && !byId.classList.contains('skeleton-card')) {
                return byId;
            }
        }

        for (const card of itemsContainer.querySelectorAll('.card')) {
            if (card.hasAttribute('data-skeleton') || card.classList.contains('skeleton-card')) {
                continue;
            }
            for (const link of card.querySelectorAll('.cardText a')) {
                const linkText = link.innerText || link.textContent;
                const match = linkText.match(/S(\d+):E(\d+)/);
                if (match
                    && parseInt(match[1], 10) === targetEpisodeNumber.season
                    && parseInt(match[2], 10) === targetEpisodeNumber.episode) {
                    return card;
                }
            }
        }

        return null;
    }

    function seasonId(season) {
        return season?.Id ?? season?.id;
    }

    function seasonName(season) {
        return season?.Name ?? season?.name;
    }

    function seasonIndex(season) {
        return season?.IndexNumber ?? season?.indexNumber;
    }

    /* The season a special is watched in. A special lives in the Specials
     * season, but the server places it after a season (AirsAfterSeasonNumber)
     * or inside one (AirsBeforeSeasonNumber) and lists it there, so when one is
     * next up the row opens on that season and badges it there. Opening on
     * Specials instead showed the special out of the season it sits in. The
     * placement fields come only with Fields=SpecialEpisodeNumbers. */
    function displaySeasonOf(episode) {
        if (!episode) return undefined;
        if (episode.ParentIndexNumber === 0) {
            const placed = episode.AirsAfterSeasonNumber ?? episode.AirsBeforeSeasonNumber;
            if (Number.isInteger(placed)) return placed;
        }
        return episode.ParentIndexNumber;
    }

    // What the row badges and scrolls to for a Next Up episode.
    function nextUpTarget(episode) {
        return episode ? {
            season: episode.ParentIndexNumber,
            episode: episode.IndexNumber,
            displaySeason: displaySeasonOf(episode),
            id: episode.Id
        } : null;
    }

    function findTargetSeason(seasons, episode) {
        if (!episode) return null;
        const shown = displaySeasonOf(episode);
        if (episode.ParentIndexNumber === 0 && shown !== 0) {
            const placed = seasons.find(s => s.IndexNumber === shown);
            if (placed) return placed;
        }
        if (episode.SeasonId) {
            const bySeasonId = seasons.find(s => s.Id === episode.SeasonId);
            if (bySeasonId) return bySeasonId;
        }
        if (episode.ParentIndexNumber !== undefined) {
            return seasons.find(s => s.IndexNumber === episode.ParentIndexNumber) || null;
        }
        return null;
    }

    /** Prefer lowest IndexNumber >= 1 (Season 1); fall back to seasons[0] (e.g. Specials-only). */
    function pickDefaultSeason(seasons) {
        const list = Array.isArray(seasons) ? seasons : [];
        if (!list.length) return null;
        let best = null;
        let bestIdx = Infinity;
        for (const season of list) {
            const n = seasonIndex(season);
            if (n == null || !Number.isFinite(Number(n))) continue;
            const num = Number(n);
            if (num >= 1 && num < bestIdx) {
                bestIdx = num;
                best = season;
            }
        }
        return best || list[0];
    }

    function buildEpisodesQueryDef(seriesId, seasonIdValue) {
        return {
            path: `/Shows/${seriesId}/Episodes`,
            queryOptions: {
                SeasonId: seasonIdValue,
                SortBy: 'IndexNumber',
                SortOrder: 'Ascending',
                Fields: 'UserData,MediaSourceCount,PrimaryImageAspectRatio',
                ImageTypeLimit: 1,
                EnableTotalRecordCount: false
            }
        };
    }

    function formatSeasonName(seasonNameValue, seasonNumber) {
        if (!seasonNameValue) {
            return `Season ${seasonNumber}`;
        }
        return seasonNameValue;
    }

    function buildSeasonViewMoreUrl(season) {
        const apiClient = window.ApiClient;
        const serverId = apiClient.serverId();
        const sid = seasonId(season);
        return `/web/#/details?id=${sid}&serverId=${serverId}`;
    }

    async function buildSeriesEpisodesSection(seriesId, seasons, initialSeason, onMultiQueryChange) {
        if (!window.sectionHelper?.loadSectionForRendering) {
            throw new Error('sectionHelper.loadSectionForRendering unavailable');
        }

        const initialIndex = Math.max(0, seasons.findIndex((season) => seasonId(season) === seasonId(initialSeason)));
        const hasMultiple = seasons.length > 1;
        const queries = seasons.map((season) => {
            const sid = seasonId(season);
            return {
                name: formatSeasonName(seasonName(season), seasonIndex(season)),
                viewMoreUrl: buildSeasonViewMoreUrl(season),
                ...buildEpisodesQueryDef(seriesId, sid)
            };
        });

        const initialSeasonObj = seasons[initialIndex];
        const sectionConfig = {
            id: `series-episodes-${seriesId}`,
            type: 'series-episodes',
            name: formatSeasonName(seasonName(initialSeasonObj), seasonIndex(initialSeasonObj)),
            enabled: true,
            order: 0,
            viewMoreUrl: buildSeasonViewMoreUrl(initialSeasonObj),
            cardFormat: 'Thumb',
            overflowCard: true,
            ttl: EPISODES_CACHE_TTL,
            userConfigurable: false,
            queries,
            _selectedQueryIndex: initialIndex
        };

        try {
            const storedLayout = await window.KefinUserHomeScreenConfig?.loadSectionItemsLayout?.(
                sectionConfig.id,
                { type: sectionConfig.type }
            );
            if (storedLayout === 'grid' || storedLayout === 'row') {
                sectionConfig.itemsLayout = storedLayout;
            }
        } catch (e) {
            WARN('Failed to restore series-episodes itemsLayout from sectionState', e);
        }

        if (hasMultiple) {
            sectionConfig.useMultiQueryPicker = true;
            sectionConfig.useQueryNamesForSection = true;
            sectionConfig.multiQueryPickerLabel = 'Select Season';
        }

        if (typeof onMultiQueryChange === 'function') {
            sectionConfig._onMultiQueryChange = onMultiQueryChange;
        }

        const loaded = await window.sectionHelper.loadSectionForRendering(sectionConfig);
        if (!loaded?.config || !loaded?.result) {
            throw new Error(`Failed to load series-episodes section for ${seriesId}`);
        }
        return loaded;
    }

    function getSectionTitleContainer(host) {
        return host?.querySelector('.series-episodes-section .sectionTitleContainer')
            || host?.querySelector('.sectionTitleContainer');
    }

    async function renderEpisodesProgressive(seriesId, seasons, initialSeason, host, onMultiQueryChange, configureSection) {
        if (!window.cardBuilder?.renderProgressiveSections) {
            WARN('cardBuilder.renderProgressiveSections unavailable');
            return null;
        }

        const mount = getEpisodesMount(host);
        if (!mount) {
            WARN('Episodes mount not found in host');
            return null;
        }

        const section = await buildSeriesEpisodesSection(seriesId, seasons, initialSeason, onMultiQueryChange);
        if (typeof configureSection === 'function') {
            configureSection(section.config);
        }
        const stagingMount = document.createElement('div');
        await window.cardBuilder.renderProgressiveSections(
            stagingMount,
            [Promise.resolve(section)],
            { showStaleDataBeforeRefresh: true }
        );

        const seasonSection = stagingMount.querySelector('.emby-scroller-container') || stagingMount.firstElementChild;
        if (!seasonSection) {
            WARN('Progressive episodes section did not render');
            return null;
        }

        seasonSection.classList.add('series-episodes-section');

        // Kept from the fork. The row scrolls by translating its contents, so
        // without this the translated cards spill out of the section on the
        // ElegantFin series page instead of being clipped by it. Drop it if the
        // section ever gains its own overflow handling upstream.
        seasonSection.style.cssText = 'overflow: hidden; display: block;';
        const scrollerContainer = seasonSection.querySelector('.emby-scroller');
        if (scrollerContainer) {
            scrollerContainer.classList.add('no-padding');
        }
        const sectionTitleContainer = seasonSection.querySelector('.sectionTitleContainer');
        if (sectionTitleContainer) {
            sectionTitleContainer.classList.add('no-padding');
        }

        mount.innerHTML = '';
        mount.appendChild(seasonSection);

        return { sectionEl: seasonSection, section };
    }

    function applyEpisodeScrollAndBadge(host, sectionEl, targetEpisodeNumber, activeSeasonIndex, nextUpHeaderText) {
        const scrollerContainer = sectionEl?.querySelector('.emby-scroller')
            || host?.querySelector('.series-episodes-section .emby-scroller');
        if (!scrollerContainer) return;

        if (targetEpisodeNumber && activeSeasonIndex !== undefined
            && (targetEpisodeNumber.displaySeason ?? targetEpisodeNumber.season) === activeSeasonIndex) {
            ensureNextUpEpisodeStyle(nextUpHeaderText);
            updateNextUpItem(targetEpisodeNumber, scrollerContainer);
            return;
        }

        window.cardBuilder.setScrollerPosition(scrollerContainer, 0, false);
        LOG('Scrolled to beginning of season (not NextUp season)');
    }

    // The Next Up badge's words, kept for the chip updateNextUpItem draws.
    let nextUpChipText = 'Next Up';

    // Fork: the badge wears the skin's unwatched-count bubble (.countIndicator),
    // the badge every card on the page shows -- the primary colour by default,
    // ElegantFin's, Abyss's light pill -- where it was a fixed black box drawn
    // by a ::after no skin could reach. Only its place and width are set here:
    // top left, and wide enough for words. Vault Tweaks' play-order row on a
    // collection draws its Next up the same way.
    function ensureNextUpEpisodeStyle(nextUpHeaderText) {
        nextUpChipText = nextUpHeaderText || 'Next Up';
        if (document.getElementById('kefinTweaks-nextUpEpisode-style')) {
            return;
        }
        const style = document.createElement('style');
        style.id = 'kefinTweaks-nextUpEpisode-style';
        style.textContent = `
            .countIndicator.kefinNextUpChip {
                position: absolute;
                top: 0.4em;
                left: 0.4em;
                right: auto;
                width: auto;
                min-width: 2em;
                padding: 0 0.65em;
                white-space: nowrap;
                pointer-events: none;
                z-index: 3;
            }
        `;
        document.head.appendChild(style);
        LOG('Added nextUpEpisode CSS with header text:', nextUpHeaderText);
    }

    function addNextUpChip(card) {
        const box = card.querySelector('.cardScalable') || card;
        const chip = document.createElement('div');
        chip.className = 'countIndicator indicator kefinNextUpChip';
        chip.textContent = nextUpChipText;
        box.appendChild(chip);
        // The default bubble is a circle (50%); a word in it wants a pill.
        const radius = window.getComputedStyle(chip).borderRadius;
        if (radius === '50%' || parseFloat(radius) > 100) chip.style.borderRadius = '1em';
    }

    // The episodes row on a page, known by the mount only insertEpisodesHost
    // makes. Not by .series-episodes-section alone: Vault Tweaks' rows (its
    // Soundtracks row) carry that class so skins style them alike, and one that
    // was on the page first was taken for the episodes row, which was then
    // never drawn.
    function findEpisodesHost(page) {
        return page?.querySelector('.series-episodes-section > .series-episodes-mount')?.parentElement || null;
    }

    function insertEpisodesHost(activePage) {
        const nextUpSection = activePage.querySelector('.nextUpSection');
        const detailPageContent = activePage.querySelector('.detailPageContent');

        let host = findEpisodesHost(activePage);
        if (host) {
            if (!getEpisodesMount(host)) {
                const mount = document.createElement('div');
                mount.className = 'series-episodes-mount';
                while (host.firstChild) {
                    mount.appendChild(host.firstChild);
                }
                host.appendChild(mount);
            }
            return host;
        }

        host = document.createElement('div');
        host.className = 'series-episodes-section';

        const mount = document.createElement('div');
        mount.className = 'series-episodes-mount';

        host.appendChild(mount);

        if (nextUpSection && nextUpSection.parentNode) {
            nextUpSection.parentNode.insertBefore(host, nextUpSection.nextSibling);
        } else if (detailPageContent) {
            const childrenCollapsible = activePage.querySelector('.detailSection #listChildrenCollapsible')
                || activePage.querySelector('#childrenCollapsible');
            if (childrenCollapsible && childrenCollapsible.parentNode) {
                childrenCollapsible.parentNode.insertBefore(host, childrenCollapsible);
            } else {
                detailPageContent.insertBefore(host, detailPageContent.firstChild);
            }
        }

        return host;
    }

    /**
     * Infer Next Up episode from the native .nextUpSection card title (S#:E#).
     * @param {HTMLElement} activePage
     * @returns {Object|null}
     */
    function inferNextUpFromDom(activePage) {
        if (!activePage) return null;

        const card = activePage.querySelector('.nextUpSection .itemsContainer .card');
        if (!card) return null;

        const titleLink = card.querySelector('.cardText-first a[title]');
        if (!titleLink) return null;

        const title = titleLink.getAttribute('title') || '';
        const match = title.match(/S(\d+)\s*:\s*E(\d+)/i);
        if (!match) return null;

        const season = parseInt(match[1], 10);
        const episode = parseInt(match[2], 10);
        if (!Number.isFinite(season) || !Number.isFinite(episode)) return null;

        let id = null;
        const href = titleLink.getAttribute('href') || '';
        const idMatch = href.match(/[?&]id=([^&]+)/i);
        if (idMatch) {
            try {
                id = decodeURIComponent(idMatch[1]);
            } catch (_) {
                id = idMatch[1];
            }
        }
        if (!id) {
            id = card.getAttribute('data-id') || card.dataset?.id || null;
        }

        const nameRemainder = title.replace(/S\d+\s*:\s*E\d+\s*-?\s*/i, '').trim();

        LOG(`Inferred Next Up from DOM: S${season}:E${episode}${id ? ` (${id})` : ''}`);
        return {
            ParentIndexNumber: season,
            IndexNumber: episode,
            Id: id,
            SeasonId: null,
            Name: nameRemainder || title
        };
    }

    /**
     * Fetches the Next Up episode for a given series
     * @param {string} seriesId - The series ID
     * @returns {Promise<Object|null>} - Episode number object with season and episode, or null
     */
    async function fetchNextUpEpisode(seriesId) {
        try {
            const apiClient = window.ApiClient;
            const userId = apiClient.getCurrentUserId();
            const serverUrl = apiClient.serverAddress();
            LOG(`Fetching Next Up episode for series: ${seriesId}`);
            const nextUpUrl = `${serverUrl}/Shows/NextUp?SeriesId=${seriesId}&UserId=${userId}&Fields=MediaSourceCount,SpecialEpisodeNumbers`;
            const nextUpRes = await fetch(nextUpUrl, { 
                headers: { "Authorization": window.apiHelper.getAuthHeader() } 
            });
            
            if (!nextUpRes.ok) {
                throw new Error(`HTTP ${nextUpRes.status}: ${nextUpRes.statusText}`);
            }
            
            const nextUpData = await nextUpRes.json();
            const items = nextUpData.Items || [];
            
            if (items.length > 0) {
                const item = items[0];
                LOG(`Fetched Next Up episode from API: ${item.Name} (S${item.ParentIndexNumber}:E${item.IndexNumber})`);
                return item;
            }
            
            LOG('No Next Up episode found in API response');
            return null;
        } catch (error) {
            ERR(`Failed to fetch Next Up episode for series ${seriesId}:`, error);
            return null;
        }
    }

    /**
     * Fetches season data by season ID
     * @param {string} seasonId - The season ID
     * @returns {Promise<Object|null>} - Season item or null
     */
    async function fetchSeasonData(seasonId) {
        try {
            const apiClient = window.ApiClient;
            const userId = apiClient.getCurrentUserId();
            const serverUrl = apiClient.serverAddress();
            LOG(`Fetching season data for season ID: ${seasonId}`);
            const seasonUrl = `${serverUrl}/Items/${seasonId}?UserId=${userId}`;
            const seasonRes = await fetch(seasonUrl, { 
                headers: { "Authorization": window.apiHelper.getAuthHeader() } 
            });
            
            if (!seasonRes.ok) {
                throw new Error(`HTTP ${seasonRes.status}: ${seasonRes.statusText}`);
            }
            
            const seasonData = await seasonRes.json();
            LOG(`Fetched season data: IndexNumber=${seasonData.IndexNumber}`);
            return seasonData;
        } catch (error) {
            ERR(`Failed to fetch season data for ${seasonId}:`, error);
            return null;
        }
    }

    /**
     * Extracts season data from the rendered DOM
     * @param {HTMLElement} activePage - The active page element
     * @returns {Array} - Array of season objects with { id, name, indexNumber }
     */
    function extractSeasonsFromDOM(activePage) {
        const seasons = [];
        
        // Check for 10.11+ seasons section first (.detailSection #listChildrenCollapsible)
        let childrenCollapsible = activePage.querySelector('.detailSection #listChildrenCollapsible');
        
        // Fallback to 10.10 seasons section (#childrenCollapsible)
        if (!childrenCollapsible) {
            childrenCollapsible = activePage.querySelector('#childrenCollapsible');
        }
        
        if (!childrenCollapsible) {
            WARN('Could not find childrenCollapsible element');
            return seasons;
        }
        
        const itemsContainer = childrenCollapsible.querySelector('.itemsContainer');
        if (!itemsContainer) {
            WARN('Could not find itemsContainer in childrenCollapsible');
            return seasons;
        }
        
        // Get all .card immediate children
        const seasonCards = itemsContainer.querySelectorAll(':scope > .card');
        
        seasonCards.forEach(card => {
            const seasonId = card.getAttribute('data-id');
            if (!seasonId) {
                return;
            }
            
            // Get season name from .cardText a link
            const cardTextLink = card.querySelector('.cardText a');
            const seasonName = cardTextLink ? (cardTextLink.innerText || cardTextLink.textContent).trim() : null;
            
            // Try to extract index number from season name or data attributes
            let indexNumber = null;
            
            // Try to parse from season name (e.g., "Season 1", "S1", etc.)
            if (seasonName) {
                const seasonMatch = seasonName.match(/Season\s+(\d+)/i) || seasonName.match(/S(\d+)/i);
                if (seasonMatch) {
                    indexNumber = parseInt(seasonMatch[1], 10);
                }
            }
            
            // If we couldn't parse from name, try data-index or other attributes
            if (indexNumber === null) {
                const dataIndex = card.getAttribute('data-index');
                if (dataIndex) {
                    indexNumber = parseInt(dataIndex, 10);
                }
            }
            
            if (seasonId) {
                seasons.push({
                    id: seasonId,
                    name: seasonName || `Season ${indexNumber || 'Unknown'}`,
                    indexNumber: indexNumber
                });
            }
        });
        
        // Sort by index number
        seasons.sort((a, b) => {
            const aIndex = a.indexNumber !== null ? a.indexNumber : 999;
            const bIndex = b.indexNumber !== null ? b.indexNumber : 999;
            return aIndex - bIndex;
        });
        
        LOG(`Extracted ${seasons.length} seasons from DOM:`, seasons);
        return seasons;
    }

    function scrollToEpisode(scrollerContainer, targetEpisodeNumber) {
        if (!scrollerContainer || !targetEpisodeNumber) return;

        const doScroll = () => {
            let targetCard = findTargetEpisodeCard(scrollerContainer, targetEpisodeNumber);

            if (!targetCard) {
                requestAnimationFrame(() => {
                    targetCard = findTargetEpisodeCard(scrollerContainer, targetEpisodeNumber);
                    if (targetCard) {
                        performEpisodeScroll(scrollerContainer, targetCard, targetEpisodeNumber);
                    } else {
                        WARN(`Could not find target episode card S${targetEpisodeNumber.season}:E${targetEpisodeNumber.episode}`);
                    }
                });
                return;
            }

            performEpisodeScroll(scrollerContainer, targetCard, targetEpisodeNumber);
        };

        requestAnimationFrame(doScroll);
    }

    function performEpisodeScroll(scrollerContainer, targetCard, targetEpisodeNumber) {
        const itemsContainer = scrollerContainer.querySelector('.itemsContainer') || scrollerContainer;
        const cards = Array.from(itemsContainer.querySelectorAll(
            ':scope > .card:not(.skeleton-card)'
        ));
        const index = cards.indexOf(targetCard);
        if (index < 0) {
            WARN(`Target episode card not in scroller card list S${targetEpisodeNumber.season}:E${targetEpisodeNumber.episode}`);
            return;
        }

        if (window.cardBuilder?.scrollToCardIndex) {
            window.cardBuilder.scrollToCardIndex(scrollerContainer, index, { animate: false });
        }

        const scrollButtons = scrollerContainer.closest('.emby-scroller-container')?.querySelector('.emby-scrollbuttons');
        if (scrollButtons) {
            const leftButton = scrollButtons.querySelector('button[data-direction="left"]');
            if (leftButton && index > 0) {
                leftButton.removeAttribute('disabled');
            }
        }

        LOG(`Scrolled to target episode S${targetEpisodeNumber.season}:E${targetEpisodeNumber.episode}`);
    }

    /**
     * Waits for the seasons section to be rendered in the DOM
     * @param {HTMLElement} activePage - The active page element
     * @param {number} maxAttempts - Maximum number of attempts
     * @param {number} interval - Interval between attempts in ms
     * @returns {Promise<HTMLElement|null>} - The childrenCollapsible element or null
     */
    function waitForSeasonsSection(activePage, maxAttempts = 10, interval = 500) {
        return new Promise((resolve) => {
            let attempts = 0;
            
            const checkForSeasons = () => {
                attempts++;
                
                // Check for 10.11+ seasons section first
                let childrenCollapsible = activePage.querySelector('.detailSection #listChildrenCollapsible');
                
                // Fallback to 10.10 seasons section
                if (!childrenCollapsible) {
                    childrenCollapsible = activePage.querySelector('#childrenCollapsible');
                }
                
                if (childrenCollapsible) {
                    const itemsContainer = childrenCollapsible.querySelector('.itemsContainer');
                    if (itemsContainer && itemsContainer.children.length > 0) {
                        LOG('Seasons section found and rendered');
                        resolve(childrenCollapsible);
                        return;
                    }
                }
                
                if (attempts >= maxAttempts) {
                    WARN('Seasons section not found after maximum attempts');
                    resolve(null);
                    return;
                }
                
                setTimeout(checkForSeasons, interval);
            };
            
            checkForSeasons();
        });
    }

    /**
     * Renders episodes section for a series
     * @param {string} seriesId - The series ID
     * @param {Array} seasons - Array of season objects from DOM
     * @param {Object} targetSeason - The target season to display
     * @param {Object} targetEpisodeNumber - Target episode number for scrolling
     * @param {string} nextUpHeaderText - Text from NextUp section header
     */
    async function renderEpisodesSection(seriesId, seasons, targetEpisode, nextUpHeaderText) {
        const activePage = document.querySelector('.libraryPage:not(.hide)');
        if (!activePage) {
            WARN('Active page not found');
            return;
        }

        if (findEpisodesHost(activePage)) {
            LOG('Episodes section already rendered, skipping');
            return;
        }

        let targetSeason = findTargetSeason(seasons, targetEpisode);
        if (!targetSeason) {
            targetSeason = pickDefaultSeason(seasons);
        }
        if (!targetSeason) {
            WARN('No seasons available to render');
            return;
        }

        const targetEpisodeNumber = nextUpTarget(targetEpisode);

        const nextUpSection = activePage.querySelector('.nextUpSection');
        if (nextUpSection) {
            nextUpSection.style.display = 'none';
        }

        const host = insertEpisodesHost(activePage);
        if (!host || !host.parentNode) {
            WARN('Could not insert episodes host');
            return;
        }

        const hookState = {
            targetEpisodeNumber,
            nextUpHeaderText,
            activeSeasonIndex: seasonIndex(targetSeason)
        };
        setEpisodeHookState(host, hookState);

        const configureSection = (sectionConfig) => {
            sectionConfig._onSectionEnhanced = (sectionEl, _config, info) => {
                const state = getEpisodeHookState(host);
                if (!state) return;
                const liveSection = sectionEl?.isConnected
                    ? sectionEl
                    : (host.querySelector('.emby-scroller-container') || host.querySelector('[data-section-id]'));
                applyEpisodeScrollAndBadge(
                    host,
                    liveSection,
                    state.targetEpisodeNumber,
                    state.activeSeasonIndex,
                    state.nextUpHeaderText
                );
                // A refresh is how a user sees an episode they just marked
                // watched; the stored Next Up is from before that, so ask again.
                if (info?.refreshed) refreshNextUp(host, seriesId);
            };
        };

        const onMultiQueryChange = (queryIndex, sectionConfig, newContent) => {
            const sectionEl = newContent
                || host.querySelector('.emby-scroller-container')
                || host.querySelector('[data-section-id]');
            const activeSeason = seasons[queryIndex];
            if (!sectionEl || !activeSeason) return;

            LOG(`Season switched via query picker: ${seasonName(activeSeason)}`);
            // Refreshes and Next Up checks compare against the season on show,
            // not the one the row opened on.
            hookState.activeSeasonIndex = seasonIndex(activeSeason);

            applyEpisodeScrollAndBadge(
                host,
                sectionEl,
                hookState.targetEpisodeNumber,
                seasonIndex(activeSeason),
                hookState.nextUpHeaderText
            );
        };

        let renderResult;
        try {
            renderResult = await renderEpisodesProgressive(
                seriesId,
                seasons,
                targetSeason,
                host,
                onMultiQueryChange,
                configureSection
            );
        } catch (err) {
            ERR('Failed to render progressive episodes section', err);
            return;
        }
        if (!renderResult) {
            return;
        }

        LOG(`Successfully rendered progressive episodes section for season ${seasonIndex(targetSeason)}`);
    }

    function updateNextUpItem(targetEpisodeNumber, scrollerContainer) {
        const existingNextUpEpisodes = scrollerContainer.querySelectorAll('.nextUpEpisode');
        for (const existingNextUpEpisode of existingNextUpEpisodes) {
            existingNextUpEpisode.classList.remove('nextUpEpisode');
        }
        scrollerContainer.querySelectorAll('.kefinNextUpChip').forEach((chip) => chip.remove());

        if (targetEpisodeNumber.season !== 1 || targetEpisodeNumber.episode !== 1) {
            const targetCard = findTargetEpisodeCard(scrollerContainer, targetEpisodeNumber);
            if (targetCard) {
                targetCard.classList.add('nextUpEpisode');
                addNextUpChip(targetCard);
                LOG(`Added nextUpEpisode class to card S${targetEpisodeNumber.season}:E${targetEpisodeNumber.episode}`);
            }
        }

        scrollToEpisode(scrollerContainer, targetEpisodeNumber);
    }

    /**
     * Processes a series page to add episodes section
     * @param {Object} series - The series item
     */
    /**
     * Hide the season row once exactly one season card is visible on it.
     *
     * Visibility rather than season count, because a card can be hidden by CSS
     * that this file knows nothing about. The Hide Specials From Season Row
     * option is the case in hand: it hides .card[data-type="Season"]
     * [data-prefix="SPE"], so a one-season-plus-Specials series renders a row
     * with a single card in it while the seasons query still reports two.
     *
     * That option only hides the card on a page carrying #animePipelineReleases,
     * a row inserted about 150ms after load, and the plugin then removes and
     * re-adds it around 900ms in -- during which the selector stops matching and
     * the card comes back. So a single reading taken when this runs can be taken
     * before the card is hidden, or during the blink while it is briefly back.
     * Watch the page instead and settle for a bounded window.
     *
     * Hiding is one-way on purpose. The first time one visible card is seen the
     * row goes and stays gone, so the blink cannot flicker the whole row in and
     * out. Nothing here ever shows a row the user's CSS left visible: a page with
     * no pipeline row keeps its Specials card, counts two, and keeps its row.
     *
     * @param {HTMLElement} activePage
     */
    function hideSeasonRowWhenOneSeasonIsVisible(activePage) {
        // Same selectors and same 10.10 fallback as renderEpisodesSection.
        const findRow = () => activePage.querySelector('.detailSection #listChildrenCollapsible')
            || activePage.querySelector('#childrenCollapsible');

        const tryHide = () => {
            const row = findRow();
            if (!row) {
                return false;
            }

            // Hidden either way: hideSpecialsSeason.css takes the Specials card
            // out with display:none, or, in a row that scrolls, visibility:hidden.
            const visible = Array.from(row.querySelectorAll('.card[data-type="Season"]'))
                .filter((card) => {
                    const style = getComputedStyle(card);
                    return style.display !== 'none' && style.visibility !== 'hidden';
                });

            if (visible.length !== 1) {
                return false;
            }

            // The seasons' own title (Vault Tweaks' Seasons Row serves it inside a
            // .vt-seasons-title with its row controls) and cards, then the section only if that
            // leaves it empty. Vault Tweaks draws a series' Specials row INSIDE
            // this section, after the seasons, so the skins place it with them;
            // hiding the whole section took the Specials row with it on exactly
            // the series this fires for, one season plus specials.
            Array.from(row.children)
                .filter((child) => child.matches('.sectionTitle, .vt-seasons-title')
                    || child.querySelector('.card[data-type="Season"]'))
                // !important: the title's wrapper is a .sectionTitleContainer,
                // which KefinTweaks lays out with display: flex !important.
                .forEach((child) => { child.style.setProperty('display', 'none', 'important'); });
            if (!Array.from(row.children).some((child) => getComputedStyle(child).display !== 'none')) {
                row.style.display = 'none';
            }
            LOG('Hid season row: one season card visible');
            return true;
        };

        if (tryHide()) {
            return;
        }

        let observer = null;
        let frame = 0;
        const stop = () => {
            clearTimeout(timer);
            if (frame) {
                cancelAnimationFrame(frame);
                frame = 0;
            }
            if (observer) {
                observer.disconnect();
                observer = null;
            }
        };

        // Long enough to cover the plugin's ~900ms remove-and-re-add, with room
        // for a slow first paint.
        const timer = setTimeout(stop, 5000);

        // One check per frame, not per mutation batch: tryHide reads computed style
        // per season card, and while the page loads its lazy images write class and
        // style every few ms, so each batch forced a whole-page style recalc for up
        // to 5s (always the full 5s on a multi-season show, where it never matches).
        // In rAF the read lands just before the frame's own recalc, still pre-paint.
        observer = new MutationObserver(() => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                if (observer && tryHide()) {
                    stop();
                }
            });
        });

        // #animePipelineReleases arriving is a childList change on the page, and
        // it is what flips the Specials card's computed display without touching
        // the card itself -- so subtree childList is the signal that matters.
        observer.observe(activePage, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'style']
        });
    }

    async function processSeriesPage(series) {
        const seriesId = series.Id;
        const activePage = document.querySelector('.libraryPage:not(.hide)');
        if (!activePage) {
            WARN('Active page not found');
            return;
        }

        // Already processed for this series on this page instance
        if (activePage.dataset.seriesEpisodesItemId === seriesId
            && (activePage.dataset.seriesEpisodesProcessed === 'true'
                || findEpisodesHost(activePage))) {
            LOG('Series page already processed for this item, skipping');
            return;
        }

        // Always the server's seasons, never the cache's. A cached list was used
        // however old it was (its IndexedDB entry is never evicted, and an
        // expired one still answers), and a series' seasons are re-created when
        // it is re-identified: a new series is TheTVDB-first and replaced after
        // Shoko, and a hand re-import gives new ids too. The row then asked for
        // a season id that no longer exists, got no episodes, and removed
        // itself, so the series showed no row at all (Bakemonogatari, a list
        // three days old with one dead id: 0 cards against 15).
        const seasonsData = await window.apiHelper.getQuery(`${ApiClient.serverAddress()}/Shows/${seriesId}/Seasons`, { useCache: false });

        // Extract seasons from DOM
        const seasons = seasonsData.Items || seasonsData || [];
        if (seasons.length === 0) {
            WARN('No seasons found');
            return;
        }

        // Get configuration
        const config = window.KefinTweaksConfig || {};
        const scripts = config.scripts || {};
        const flattenConfig = config.flattenSingleSeasonShows || {};
        const isScriptEnabled = scripts.flattenSingleSeasonShows !== false; // Default to true if not set
        const hideSingleSeasonContainer = flattenConfig.hideSingleSeasonContainer === true;

        // Only proceed if script is enabled or if single season
        const isSingleSeason = seasons.length === 1;
        if (!isSingleSeason && !isScriptEnabled) {
            LOG('Multi-season show and Episodes On Series Page script is disabled, skipping');
            return;
        }

        // Prefer Next Up from native DOM (already painted); API only if missing
        const pageForUi = document.querySelector('.libraryPage:not(.hide)') || activePage;
        let targetEpisode = inferNextUpFromDom(pageForUi);
        // The card carries no placement, so a special next up is asked for
        // again with it (see displaySeasonOf).
        if (!targetEpisode || targetEpisode.ParentIndexNumber === 0) {
            targetEpisode = (await fetchNextUpEpisode(seriesId)) || targetEpisode;
        }
        let targetEpisodeNumber = null;
        
        // Determine target season
        let targetSeason = null;
        
        if (targetEpisode) {
            // Set targetEpisodeNumber for compatibility
            targetEpisodeNumber = nextUpTarget(targetEpisode);

            // A placed special's own season first, then SeasonId, then index number
            targetSeason = findTargetSeason(seasons, targetEpisode);
        }
        
        // Fallback to Season 1 (lowest IndexNumber >= 1) if NextUp not found or season not in list
        if (!targetSeason) {
            targetSeason = pickDefaultSeason(seasons);
            // If we have NextUp but season not found, use first episode of default season
            if (targetEpisodeNumber && !seasons.find(s => s.IndexNumber === targetEpisodeNumber.season)) {
                targetEpisodeNumber = { season: targetSeason.IndexNumber, episode: 1 };
                LOG(`NextUp season not in seasons list, defaulting to first episode of season ${targetSeason.IndexNumber}`);
            } else if (!targetEpisodeNumber) {
                targetEpisodeNumber = { season: targetSeason.IndexNumber, episode: 1 };
                LOG(`No NextUp found, defaulting to first episode of season ${targetSeason.IndexNumber}`);
            }
        }

        // Extract NextUp header text
        let nextUpHeaderText = 'Next Up';
        const nextUpSection = pageForUi.querySelector('.nextUpSection');
        if (nextUpSection) {
            const nextUpHeader = nextUpSection.querySelector('.sectionTitle, h2, h3');
            if (nextUpHeader) {
                nextUpHeaderText = nextUpHeader.textContent.trim() || 'Next Up';
                LOG(`Extracted NextUp header text: "${nextUpHeaderText}"`);
            }
        }

        // Render episodes section
        await renderEpisodesSection(seriesId, seasons, targetEpisode, nextUpHeaderText);

        // Hide the season row when only one season is actually on screen.
        //
        // Not `seasons.length === 1`, which is what this used to ask. A series with
        // one season plus a Specials season answers 2, so the row survived -- and
        // with the Hide Specials From Season Row option on, what survived was a row
        // containing exactly one visible card. Counting what is rendered instead of
        // what the API returned covers that case and any other stylesheet that
        // hides a season card, without this file having to know which ones exist.
        //
        // (The old test also named childrenCollapsible, which is declared in
        // renderEpisodesSection and in the host-insertion helper but never in this
        // function, so it threw ReferenceError whenever both flags were true. &&
        // short circuits, so with the option off the name was never evaluated and
        // nothing ever reported a fault.)
        if (hideSingleSeasonContainer) {
            hideSeasonRowWhenOneSeasonIsVisible(activePage);
        }

        // Mark as processed for this series id (item-scoped for double onViewPage invokes)
        const pageToMark = document.querySelector('.libraryPage:not(.hide)') || pageForUi;
        pageToMark.dataset.seriesEpisodesProcessed = 'true';
        pageToMark.dataset.seriesEpisodesItemId = seriesId;
    }

    /* Ask the server for Next Up again and move the badge and scroll to it.
     *
     * Run when a series page is shown again and when the row is refreshed: both
     * are how a user comes back after marking an episode watched, and the Next
     * Up the row was drawn with is from before that. Compared against the
     * season ON SHOW (the picker updates it), so a row switched to another
     * season is not badged or scrolled for an episode it does not hold.
     * Nothing to do when Next Up has not changed. */
    async function refreshNextUp(host, seriesId) {
        const nextUpItem = await fetchNextUpEpisode(seriesId);
        if (!nextUpItem) {
            LOG('No Next Up item found, skipping');
            return;
        }
        if (!host?.isConnected) return;

        const target = nextUpTarget(nextUpItem);
        const state = getEpisodeHookState(host);
        if (!state) {
            // A row this file did not draw: badge it as before.
            const scroller = host.querySelector('.emby-scroller');
            if (scroller) updateNextUpItem(target, scroller);
            return;
        }
        const badged = host.querySelector('.nextUpEpisode');
        if (state.targetEpisodeNumber?.id === target.id && badged?.dataset.id === target.id) {
            LOG('Next Up unchanged, skipping');
            return;
        }

        state.targetEpisodeNumber = target;
        const liveSection = host.querySelector('.emby-scroller-container') || host.querySelector('[data-section-id]');
        applyEpisodeScrollAndBadge(host, liveSection, target, state.activeSeasonIndex, state.nextUpHeaderText);
    }

    async function verifyNextUpItem(seriesId) {
        const host = findEpisodesHost(document.querySelector('.libraryPage:not(.hide)'));
        if (!host) {
            LOG('Episodes row not found, skipping Next Up check');
            return;
        }
        await refreshNextUp(host, seriesId);
    }

    function getSeriesIdFromHash(hash = window.location.hash) {
        try {
            const match = String(hash || window.location.href).match(/[\?&]id=([^&]+)/);
            return match ? decodeURIComponent(match[1]) : null;
        } catch (_) {
            return null;
        }
    }

    /**
     * Initialize the series episodes hook
     */
    function initializeSeriesEpisodesHook() {
        if (!window.KefinTweaksUtils || !window.KefinTweaksUtils.onViewPage) {
            WARN('KefinTweaksUtils.onViewPage not available, retrying in 1 second');
            setTimeout(initializeSeriesEpisodesHook, 1000);
            return;
        }

        LOG('Registering series episodes handler with KefinTweaksUtils');

        window.KefinTweaksUtils.onViewPage(
            async (view, element, hash, itemPromise) => {
                const currentItemId = getSeriesIdFromHash(hash);
                const activePage = document.querySelector('.libraryPage:not(.hide)');
                if (!activePage) return;

                const existingSection = findEpisodesHost(activePage);
                const processedForId = activePage.dataset.seriesEpisodesItemId;

                // Only treat as already done when this page was processed for the current item
                if (currentItemId
                    && processedForId === currentItemId
                    && (activePage.dataset.seriesEpisodesProcessed === 'true' || existingSection)) {
                    LOG('Existing episodes section for current item, only verifying NextUp item');
                    verifyNextUpItem(currentItemId);
                    return;
                }

                // Before the item is known: it is fetched while jellyfin-web
                // draws the page, and the seasons can be drawn first. Any other
                // page has no seasons to hide and ends this when it resolves.
                const endPending = markEpisodesPending();
                try {
                    const item = await itemPromise;

                    if (!item || item.Type !== 'Series') {
                        return;
                    }

                    LOG(`Found series: ${item.Id} (${item.Name})`);

                    await processSeriesPage(item);
                } finally {
                    endPending();
                }
            },
            {
                pages: ['details']
            }
        );

        LOG('Series episodes hook initialized');
    }

    // The row's exact episodes query, for scripts that must drop its cache
    // entries by URL: the Specials Order plugin (sandbox) changes a season's
    // episodes and Next Up per user, then presses the row's refresh. Reading
    // the query from here keeps it from drifting out of step with a copy.
    window.KefinTweaksSeriesEpisodes = { buildEpisodesQueryDef };

    // Initialize the hook when the script loads
    function initialize() {
        if (!window.KefinTweaksUtils || !window.KefinTweaksUtils.onViewPage) {
            WARN('KefinTweaksUtils not available, retrying in 1 second');
            setTimeout(initialize, 1000);
            return;
        }

        initializeSeriesEpisodesHook();
    }

    // Start initialization
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }

    LOG('Script loaded successfully');
})();

