// KefinTweaks Infinite Scroll
// Adds infinite scrolling to media library pages (Movies, TV, Music)
// Requires: cardBuilder.js module to be loaded before this script

(function () {    
    const RETRY_ATTEMPTS = 3;
    const RETRY_DELAY = 1000;
    
    // Common logging functions
    const LOG = (...args) => console.log('[KefinTweaks InfiniteScroll]', ...args);
    const WARN = (...args) => console.warn('[KefinTweaks InfiniteScroll]', ...args);
    const ERR = (...args) => console.error('[KefinTweaks InfiniteScroll]', ...args);
    
    LOG('Initializing...');
    
    // Supported pages (same as headerTabs)
    const SUPPORTED_PAGES = ['tv.html', 'movies.html', 'music.html', 'tv', 'movies', 'music'];
    
    // Media type configurations - Read from centralized config or use defaults
    const MEDIA_CONFIGS = {
        'movies.html': {
            includeItemTypes: 'Movie',
            context: 'movies',
            sortBy: 'SortName,ProductionYear'
        },
        'tv.html': {
            includeItemTypes: 'Series',
            context: 'tvshows',
            sortBy: 'SortName,ProductionYear'
        },
        'music.html': {
            includeItemTypes: 'Music',
            context: 'music',
            sortBy: 'SortName,ProductionYear'
        },
        'movies': {
            includeItemTypes: 'Movie',
            context: 'movies',
            sortBy: 'SortName,ProductionYear'
        },
        'tv': {
            includeItemTypes: 'Series',
            context: 'tvshows',
            sortBy: 'SortName,ProductionYear'
        },
        'music': {
            includeItemTypes: 'Music',
            context: 'music',
            sortBy: 'SortName,ProductionYear'
        }
    };
    
    let userId = null;
    const limit = 100;
    
    let currentPage = null;
    let currentTab = 0;
    let startIndex = 0;
    let loading = false;
    let hasMore = true;
    let totalRecordCount = null; // Track total items available from API
    let retryCount = 0;
    // scrollState removed - not needed
    let scrollTimeout = null;
    let isScrollTriggered = false; // Prevent multiple triggers
    let isRequestInProgress = false; // Blocking flag to prevent multiple simultaneous requests
    let hasInitialized = false; // Prevent multiple initializations
    let isInitializing = false; // Prevent concurrent initializations
    let lastQuerySignature = null; // Detects mid-view sort/filter changes

    // Create loading indicator element
    function createLoadingIndicator() {
        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'infinite-scroll-loading';
        loadingDiv.id = 'infinite-scroll-loading-indicator';
        loadingDiv.innerHTML = `
            <div class="spinner"></div>
            <span>Loading more content...</span>
        `;
        return loadingDiv;
    }
    
    // Show loading indicator (after `anchor` when given, else after the legacy grid)
    function showLoadingIndicator(anchor) {
        let loadingIndicator = document.getElementById('infinite-scroll-loading-indicator');

        if (!loadingIndicator) {
            loadingIndicator = createLoadingIndicator();

            // Find the container and append the loading indicator as a sibling
            const container = anchor || getContainer();
            if (container && container.parentNode) {
                container.parentNode.insertBefore(loadingIndicator, container.nextSibling);
            } else {
                // Fallback: append to body
                document.body.appendChild(loadingIndicator);
            }
        }
        
        // Show with animation
        setTimeout(() => {
            loadingIndicator.classList.add('show');
        }, 10);
        
        LOG('Loading indicator shown');
    }
    
    // Hide loading indicator
    function hideLoadingIndicator() {
        const loadingIndicator = document.getElementById('infinite-scroll-loading-indicator');
        if (loadingIndicator) {
            loadingIndicator.classList.remove('show');
            
            // Remove from DOM after animation
            setTimeout(() => {
                if (loadingIndicator.parentNode) {
                    loadingIndicator.parentNode.removeChild(loadingIndicator);
                }
            }, 300);
            
            LOG('Loading indicator hidden');
        }
    }

    // Add CSS to hide paging controls when infinite scroll is active
    function addInfiniteScrollCSS() {
        // Check if infinite scroll is enabled in configuration
        const isEnabled = window.KefinTweaksConfig?.scripts?.infiniteScroll !== false;
        if (!isEnabled) {
            LOG('Infinite scroll disabled in configuration, skipping CSS addition');
            return;
        }
        
        const styleId = 'infinite-scroll-paging-hide';
        
        // Check if style already exists
        if (document.getElementById(styleId)) {
            return;
        }
        
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            
            
            /* Infinite scroll loading indicator */
            .infinite-scroll-loading {
                display: flex;
                flex-direction: column;
                gap: 10px;
                justify-content: center;
                align-items: center;
                padding: 20px;
                margin: 20px 0;
                border-radius: 8px;
                font-size: 14px;
                color: #666;
                opacity: 0;
                transition: opacity 0.3s ease;
            }
            
            .infinite-scroll-loading.show {
                opacity: 1;
            }
            
            .infinite-scroll-loading .spinner {
                width: 20px;
                height: 20px;
                border: 2px solid #f3f3f3;
                border-top: 2px solid #3498db;
                border-radius: 50%;
                animation: infinite-scroll-spin 1s linear infinite;
                margin-right: 10px;
            }
            
            @keyframes infinite-scroll-spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        `;
        
        document.head.appendChild(style);
        LOG('Added CSS to hide paging controls for infinite scroll');
    }

    // Wait for ApiClient to be available
    function waitForApiClient() {
        return new Promise((resolve) => {
            if (typeof ApiClient !== 'undefined' && ApiClient._serverInfo && ApiClient._serverInfo.UserId) {
                LOG('ApiClient ready, userId:', ApiClient._serverInfo.UserId);
                resolve();
            } else {
                LOG('Waiting for ApiClient...');
                setTimeout(() => waitForApiClient().then(resolve), 100);
            }
        });
    }
    
    // Wait for cardBuilder to be available
    function waitForCardBuilder() {
        return new Promise((resolve) => {
            if (typeof window.cardBuilder !== 'undefined' && window.cardBuilder.buildCard) {
                LOG('cardBuilder ready');
                resolve();
            } else {
                LOG('Waiting for cardBuilder...');
                setTimeout(() => waitForCardBuilder().then(resolve), 100);
            }
        });
    }

    // Page detection function (same as headerTabs)
    function getCurrentPage() {
        const hash = window.location.hash;
        const hashMatches = hash.match(/#\/([^?]+)/g);
        
        if (!hashMatches || hashMatches.length === 0) {
            LOG('No hash matches found for:', hash);
            return null;
        }
        
        for (const match of hashMatches) {
            const pageFromHash = match.replace('#/', '');
            if (SUPPORTED_PAGES.includes(pageFromHash)) {
                return pageFromHash;
            }
        }
        return null;
    }
    
    // Get current tab index from URL
    function getCurrentTab() {
        const hash = window.location.hash;
        let searchParams = '';
        
        if (hash.includes('?')) {
            searchParams = hash.split('?')[1];
        } else {
            searchParams = window.location.search.substring(1);
        }
        
        const urlParams = new URLSearchParams(searchParams);
        const tabParam = urlParams.get('tab');
        return tabParam ? parseInt(tabParam, 10) : 0;
    }
    
    // State persistence functions - REMOVED
    // We don't need to store scroll state as it can cause issues with infinite scroll behavior
    
    function getParentId() {
        const match = window.location.hash.match(/topParentId=([^&]+)/);
        return match ? match[1] : null;
    }

    // Get current sort settings from Jellyfin's localStorage keys
    function getCurrentSortSettings() {
        const userId = ApiClient.getCurrentUserId();
        const parentId = getParentId();
        const page = getCurrentPage();
        
        if (!userId || !parentId || !page) {
            LOG('Missing required IDs for sort detection:', { userId, parentId, page });
            return null;
        }
        
        // Map page to media type
        // Keys must cover both the legacy .html page names and the extensionless
        // routes modern Jellyfin uses (10.9+). Missing the extensionless keys made
        // this return null on current servers, which silently dropped the user's
        // sort AND filter settings — infinite scroll then appended UNFILTERED pages
        // after Jellyfin's filtered first page.
        const mediaTypeMap = {
            'movies.html': 'movies',
            'tv.html': 'series',
            'movies': 'movies',
            'tv': 'series'
        };
        
        const mediaType = mediaTypeMap[page];
        if (!mediaType) {
            LOG('Unsupported page for sort detection:', page);
            return null;
        }
        
        // Build localStorage keys
        const storageKey = `${userId}-${parentId}-${mediaType}`;
        const filterKey = `${userId}-${parentId}-${mediaType}-filter`;
        
        LOG('Looking for sort settings in localStorage keys:', { storageKey, filterKey });
        
        try {
            // Get main sort settings
            const sortData = JSON.parse(localStorage.getItem(storageKey) || '{}');
            const filterData = JSON.parse(localStorage.getItem(filterKey) || '{}');
            
            LOG('Found sort data:', sortData);
            LOG('Found filter data:', filterData);
            
            return {
                sortBy: sortData.SortBy || 'SortName,ProductionYear',
                sortOrder: sortData.SortOrder || 'Ascending',
                filters: filterData.Filters || '',
                years: filterData.Years || '',
                genres: filterData.Genres || '',
                tags: filterData.Tags || '',
                // Add other filter properties as needed
            };
        } catch (error) {
            ERR('Error parsing sort settings from localStorage:', error);
            return null;
        }
    }

    // Get current alpha picker selection
    function getCurrentAlphaPicker() {
        const page = getCurrentPage();
        if (!page) return null;
        
        let activeTab = null;
        if (page === 'tv.html' || page === 'tv') {
            activeTab = document.querySelector("#seriesTab.is-active");
        } else if (page === 'movies.html' || page === 'movies') {
            activeTab = document.querySelector("#moviesTab.is-active");
        }
        
        if (!activeTab) return null;
        
        const alphaPickerRow = activeTab.querySelector(".alphaPickerRow");
        if (!alphaPickerRow) return null;
        
        const selectedButton = alphaPickerRow.querySelector(".alphaPickerButton-selected");
        if (!selectedButton) return null;
        
        const dataValue = selectedButton.getAttribute('data-value');
        LOG('Found alpha picker selection:', dataValue);
        
        return dataValue;
    }

    // Get current start index based on existing items count
    function getCurrentStartIndex() {
        const container = getContainer();
        if (!container) return 0;
        
        const existingItemsCount = container.children.length;
        LOG('Current start index based on existing items:', existingItemsCount);
        
        return existingItemsCount;
    }

    // Update pagination display to show current range
    function updatePaginationDisplay() {        
        const listPagings = document.querySelectorAll(".page:not(.hide) .pageTabContent.is-active .listPaging");
        if (!listPagings.length) return;
        
        listPagings.forEach(listPaging => {
            const span = listPaging.querySelector("span");
            if (!span) return;
            
            const container = getContainer();
            if (!container) return;
            
            const currentItemsCount = container.children.length;
            const totalCount = totalRecordCount || '?';
            
            // Update the display to show current range
            span.textContent = `1-${currentItemsCount} of ${totalCount}`;
            LOG('Updated pagination display:', { currentItemsCount, totalCount });
        });
    }

    function getContainer() {
        const libraryPage = document.querySelector(".libraryPage:not(.hide)");
        if (!libraryPage) return null;
        
        // Check if we're on the correct active tab
        const page = getCurrentPage();
        if (!page) return null;
        
        let activeTab = null;
        if (page === 'tv.html' || page === 'tv') {
            activeTab = libraryPage.querySelector("#seriesTab.is-active") || document.querySelector("#tvshowsPage:not(.hide)");
        } else if (page === 'movies.html' || page === 'movies') {
            activeTab = libraryPage.querySelector("#moviesTab.is-active") || document.querySelector("#moviesPage:not(.hide)");
        }
        
        if (!activeTab) {
            return null;
        }
        
        const container = activeTab.querySelector(".itemsContainer");
        if (!container) {
            return null;
        }
        
        return container;
    }

    /**
     * Infer card format from existing cards in the items container.
     * @param {Element} container
     * @returns {string|null} 'backdrop'|'square'|'banner'|'portrait'|null
     */
    function inferCardFormatFromContainer(container) {
        if (!container) return null;
        const existing = container.querySelector('.card');
        if (!existing) return null;

        if (existing.classList.contains('backdropCard') || existing.classList.contains('overflowBackdropCard')) {
            return 'backdrop';
        }
        if (existing.classList.contains('squareCard') || existing.classList.contains('overflowSquareCard')) {
            return 'square';
        }
        if (existing.classList.contains('bannerCard') || existing.classList.contains('overflowBannerCard')) {
            return 'banner';
        }
        if (existing.classList.contains('portraitCard') || existing.classList.contains('overflowPortraitCard')) {
            return 'portrait';
        }
        return null;
    }

    async function loadMore() {
        LOG('LoadMore called:', { loading, hasMore, isRequestInProgress, isScrollTriggered });
        
        if (loading || !hasMore || isRequestInProgress) {
            LOG('LoadMore blocked:', { loading, hasMore, isRequestInProgress });
            return;
        }
        
        // Don't load more if there are no items in the container (page still loading)
        const container = getContainer();
        if (container && container.children.length === 0) {
            LOG('LoadMore blocked: No items in container yet (page still loading)');
            return;
        }
        
        LOG('Starting loadMore request...');
        loading = true;
        isRequestInProgress = true;
        
        // Show loading indicator
        showLoadingIndicator();

        // Wait for ApiClient to be ready
        if (!userId) {
            LOG('Waiting for ApiClient before loading...');
            await waitForApiClient();
        }
        
        // Wait for cardBuilder to be ready
        await waitForCardBuilder();

        const page = getCurrentPage();
        const tab = getCurrentTab();
        
        if (!page) {
            WARN("No supported page detected");
            loading = false;
            isRequestInProgress = false;
            hideLoadingIndicator();
            return;
        }

        const parentId = getParentId();
        if (!parentId) {
            WARN("No topParentId found in URL");
            loading = false;
            isRequestInProgress = false;
            hideLoadingIndicator();
            return;
        }

        const mediaConfig = MEDIA_CONFIGS[page];
        if (!mediaConfig) {
            WARN("No media configuration found for page:", page);
            loading = false;
            isRequestInProgress = false;
            hideLoadingIndicator();
            return;
        }

        // Double-check ApiClient is available
        if (typeof ApiClient === 'undefined') {
            ERR('ApiClient is not available');
            loading = false;
            isRequestInProgress = false;
            hideLoadingIndicator();
            return;
        }

        // Get current start index based on existing items
        startIndex = getCurrentStartIndex();
        
        // Get current sort settings from localStorage
        const sortSettings = getCurrentSortSettings();
        let apiParams = {
            SortBy: mediaConfig.sortBy, // fallback
            SortOrder: "Ascending", // fallback
            IncludeItemTypes: mediaConfig.includeItemTypes,
            Recursive: true,
            Fields: "PrimaryImageAspectRatio,MediaSourceCount",
            ImageTypeLimit: 1,
            EnableImageTypes: "Primary,Backdrop,Banner,Thumb",
            ParentId: parentId,
            StartIndex: startIndex,
            Limit: limit
        };

        // Apply detected sort settings if available
        if (sortSettings) {
            LOG('Using detected sort settings:', sortSettings);
            apiParams.SortBy = sortSettings.sortBy;
            apiParams.SortOrder = sortSettings.sortOrder;
            
            // Add filter parameters if they exist
            if (sortSettings.filters) {
                apiParams.Filters = sortSettings.filters;
            }
            if (sortSettings.years) {
                apiParams.Years = sortSettings.years;
            }
            if (sortSettings.genres) {
                apiParams.Genres = sortSettings.genres;
            }
            if (sortSettings.tags) {
                apiParams.Tags = sortSettings.tags;
            }
        } else {
            LOG('Using fallback sort settings');
        }

        // Add alpha picker support
        const alphaPicker = getCurrentAlphaPicker();
        if (alphaPicker) {
            apiParams.NameStartsWith = alphaPicker;
            LOG('Added alpha picker filter:', alphaPicker);
        }

        // If the effective query (sort/filters/alpha) changed since the last load —
        // the user applied a filter without navigating — stale hasMore/total state
        // from the previous query must not block or miscount the new one.
        const querySignature = JSON.stringify({
            SortBy: apiParams.SortBy,
            SortOrder: apiParams.SortOrder,
            Filters: apiParams.Filters || '',
            Years: apiParams.Years || '',
            Genres: apiParams.Genres || '',
            Tags: apiParams.Tags || '',
            NameStartsWith: apiParams.NameStartsWith || '',
            ParentId: apiParams.ParentId
        });
        if (lastQuerySignature !== null && querySignature !== lastQuerySignature) {
            LOG('Query settings changed since last load, resetting paging state');
            hasMore = true;
            totalRecordCount = null;
        }
        lastQuerySignature = querySignature;

        const url = ApiClient.getUrl("Users/" + ApiClient.getCurrentUserId() + "/Items", apiParams);

        LOG('Loading more items:', { page, tab, startIndex, limit, url });

        try {
            const result = await ApiClient.getJSON(url);

            // Update total record count from API response
            if (result.TotalRecordCount !== undefined) {
                totalRecordCount = result.TotalRecordCount;
                LOG('Updated total record count from API:', totalRecordCount);
            }

            if (result.Items && result.Items.length > 0) {
                const container = getContainer();
                if (container) {
                    // Check if cardBuilder is available
                    if (typeof window.cardBuilder === 'undefined' || !window.cardBuilder.buildCard) {
                        ERR('cardBuilder not available or buildCard method missing');
                        loading = false;
                        isRequestInProgress = false;
                        hideLoadingIndicator();
                        return;
                    }
                    
                    LOG('Building cards:', { 
                        itemCount: result.Items.length, 
                        context: mediaConfig.context,
                        container: container 
                    });
                    
                    // Build each card individually and append to container
                    const cardFormat = inferCardFormatFromContainer(container);
                    LOG('Inferred card format from container:', cardFormat);
                    result.Items.forEach((item, index) => {
                        const card = window.cardBuilder.buildCard(item, false, cardFormat);
                        card.setAttribute('data-index', startIndex + index);
                        container.appendChild(card);
                    });
                    if (typeof window.cardBuilder.registerLazyImagesIn === 'function') {
                        window.cardBuilder.registerLazyImagesIn(container);
                    }
                    
                    LOG('Cards built successfully');
                }
                startIndex += result.Items.length;
                
                // Update pagination display
                updatePaginationDisplay();
                
                // Update hasMore based on total record count
                if (totalRecordCount !== null) {
                    hasMore = startIndex < totalRecordCount;
                    LOG('hasMore updated based on total count:', { 
                        startIndex, 
                        totalRecordCount, 
                        hasMore 
                    });
                } else {
                    // Fallback to old logic if no total count available
                    hasMore = result.Items.length >= limit;
                    LOG('hasMore updated using fallback logic:', { 
                        itemsLength: result.Items.length, 
                        limit, 
                        hasMore 
                    });
                }
                
                // Scroll state persistence removed - not needed
                
                LOG('Loaded items successfully:', { 
                    loaded: result.Items.length, 
                    startIndex, 
                    totalRecordCount,
                    hasMore 
                });
            } else {
                hasMore = false;
                LOG('No more items to load (empty result)');
            }
            
            // Reset retry count on success
            retryCount = 0;
            
        } catch (err) {
            ERR("Infinite scroll load error", err);
            
            // Retry logic
            if (retryCount < RETRY_ATTEMPTS) {
                retryCount++;
                WARN(`Retrying loadMore (attempt ${retryCount}/${RETRY_ATTEMPTS})`);
                setTimeout(() => {
                    loading = false;
                    isRequestInProgress = false;
                    loadMore();
                }, RETRY_DELAY * retryCount);
                return;
            } else {
                ERR("Max retry attempts reached, giving up");
                hasMore = false;
            }
        } finally {
            loading = false;
            isRequestInProgress = false;
            
            // Hide loading indicator
            hideLoadingIndicator();
        }
    }

    function setupScrollWatcher() {
        // Remove any existing scroll listener
        window.removeEventListener("scroll", handleScroll);
        
        // Add throttled scroll listener
        window.addEventListener("scroll", handleScroll);
        LOG('Scroll watcher setup complete');
    }
    
    function handleScroll() {
        // Throttle scroll events - only check every 100ms
        if (scrollTimeout) {
            clearTimeout(scrollTimeout);
        }
        
        scrollTimeout = setTimeout(() => {
            checkScrollPosition();
        }, 100);
    }
    
    function checkScrollPosition() {
        // Don't trigger if already loading, no more items, or request in progress
        if (loading || !hasMore || isScrollTriggered || isRequestInProgress) {
            return;
        }
        
        // Don't trigger when not on a supported page
        const container = getContainer();
        if (!container) {
            return;
        }
        
        // Don't trigger if there are no items in the container (page still loading)
        const existingItemsCount = container.children.length;
        if (existingItemsCount === 0) {
            LOG('Scroll check blocked: No items in container yet (page still loading)');
            return;
        }

        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const windowHeight = window.innerHeight;
        const documentHeight = document.documentElement.scrollHeight;
        
        // Calculate distance from bottom - trigger when one viewport height away
        const distanceFromBottom = documentHeight - (scrollTop + windowHeight);
        const triggerThreshold = windowHeight; // One viewport height from bottom
        
        if (distanceFromBottom <= triggerThreshold) {
            isScrollTriggered = true;
            LOG('Triggering loadMore from scroll (one viewport height from bottom)');
            loadMore().finally(() => {
                // Reset trigger flag after load completes
                setTimeout(() => {
                    isScrollTriggered = false;
                    LOG('Scroll trigger flag reset');
                }, 1000); // Wait 1 second before allowing next trigger
            });
        }
    }

    // Reset state when navigating to a new library or tab
    function reset() {
        const page = getCurrentPage();
        const tab = getCurrentTab();
        
        LOG('Resetting infinite scroll state:', { page, tab });
        
        // startIndex will be calculated dynamically based on existing items
        hasMore = true;
        totalRecordCount = null;
        loading = false;
        retryCount = 0;
        isScrollTriggered = false;
        isRequestInProgress = false;
        
        // Scroll state restoration removed - not needed
        
        // Clear container if switching pages/tabs
        if (currentPage !== page || currentTab !== tab) {
            const container = getContainer();
            if (container) {
                //container.innerHTML = '';
                LOG('[REMOVED] Cleared container for new page/tab');
            }
            hasInitialized = false; // Reset initialization flag for new page/tab
            isInitializing = false; // Reset initializing flag for new page/tab
        }
        
        currentPage = page;
        currentTab = tab;
    }

    // Check if we should initialize infinite scroll
    function shouldInitialize() {
        if (hasInitialized) return false;

        // Jellyfin 12's modern layout renders library grids with React and pages
        // them with its own controls; cards appended into its container vanish on
        // the next render and throw off the paging. This path is the legacy
        // layout's; the modern one has its own below (modernCheck).
        if (window.KefinTweaksUtils?.isModernUI?.()) return false;

        const page = getCurrentPage();
        const container = getContainer();
        
        if (!page) {
            return false;
        }
        
        if (!container) {
            LOG('No active tab container found, waiting...');
            return false;
        }
        
        if (page === 'tv.html' || page === 'tv' || page === 'movies.html' || page === 'movies') {
            return true;
        }

        return false;
    }
    
    // Initialize infinite scroll
    async function initialize() {
        if (hasInitialized || isInitializing) {
            return;
        }
        
        LOG('Initializing infinite scroll');
        isInitializing = true;
        hasInitialized = true;
        
        try {
            // Add CSS to hide paging controls
            addInfiniteScrollCSS();
            
            // Wait for ApiClient to be ready
            if (!userId) {
                LOG('Waiting for ApiClient before initialization...');
                await waitForApiClient();
            }
            
            // Wait for cardBuilder to be ready
            await waitForCardBuilder();
            
            reset();
            //loadMore(); // load first page
            setupScrollWatcher();
        } finally {
            isInitializing = false;
        }
    }
    
    // Scroll state loading removed - not needed

    function tryInitializeFromView() {
        if (shouldInitialize()) {
            initialize().catch(err => ERR('Initialization failed:', err));
            return true;
        }
        return false;
    }

    function armLibraryPageInit() {
        if (tryInitializeFromView()) return;
        const utils = window.KefinTweaksUtils;
        if (utils?.pollUntil) {
            utils.pollUntil(() => (tryInitializeFromView() ? true : null), {
                intervalMs: 200,
                timeoutMs: 15000
            });
            return;
        }
        // Fallback brief poll
        let tries = 0;
        const timer = setInterval(() => {
            tries += 1;
            if (tryInitializeFromView() || tries >= 75) clearInterval(timer);
        }, 200);
    }

    function startInfiniteScrollHook() {
        const utils = window.KefinTweaksUtils;
        if (!utils?.onViewPage) {
            setTimeout(startInfiniteScrollHook, 500);
            return;
        }
        utils.onViewPage(() => {
            // A new navigation context gets one fresh init. Nothing else clears
            // hasInitialized once an init has run on an unchanged page and tab
            // (reset() clears it only on a change), and shouldInitialize()
            // refuses while it is set: the next library visited would keep the
            // previous one's hasMore and totals and never initialise.
            hasInitialized = false;
            armLibraryPageInit();
        }, { pages: SUPPORTED_PAGES });
        armLibraryPageInit();
    }

    startInfiniteScrollHook();

    // ---------------------------------------------------------------------
    // Jellyfin 12 modern (React) layout
    //
    // React owns the library grid there. The pages after React's go into that
    // same grid, so they flow on from its last, often half-full, row (a
    // container of our own below it started a new row and left React's last
    // card alone on its line). React does not track nodes it did not create:
    // it keeps them while it updates its own cards, and drops them only with
    // the whole grid (a new query, which clears ours anyway). Should it append
    // a card after ours or drop ours, the observer puts ours back at the end.
    //
    // The query is React's own, rebuilt from the view settings React keeps in
    // localStorage ("<view> - <libraryId>"; written synchronously on every
    // sort, filter, letter and page change) the way jellyfin-web 12.4's
    // useFetchItems/utils/items.ts build it. Reading the request React sent
    // instead proved unreliable: resource timing sometimes never reported it,
    // and a stale query put React's next page into our cards a second time.
    //
    // Series tab of a TV library and Movies tab of a movie library only: the
    // two grids the legacy layout's infinite scroll covered.
    // ---------------------------------------------------------------------
    const OWN_CARD_CLASS = 'kt-infinite-scroll-card';
    const MODERN_VIEWS = {
        tv: { view: 'series', itemType: 'Series' },
        movies: { view: 'movies', itemType: 'Movie' }
    };
    const modern = {
        signature: null,
        reactContainer: null,
        cards: [],
        hasMore: true,
        loading: false,
        generation: 0
    };

    function storageGet(key) {
        try { return localStorage.getItem(key); } catch (e) { return null; }
    }

    // The library tab on screen, as jellyfin-web's useCurrentTab picks it:
    // ?tab=, else the library's landing view, else the first tab.
    function getModernView() {
        const match = window.location.hash.match(/^#\/(tv|movies)\?/);
        if (!match) return null;
        const config = MODERN_VIEWS[match[1]];
        const parentId = getParentId();
        if (!parentId) return null;
        const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
        const tab = params.get('tab');
        if (tab !== null) {
            if (parseInt(tab, 10) !== 0) return null;
        } else {
            const landing = storageGet(`${ApiClient.getCurrentUserId()}-landing-${parentId}`);
            // The grid is index 0 and the default; any other known landing view is another tab.
            if (landing && landing !== config.view) return null;
        }
        return { ...config, parentId };
    }

    function getModernReactContainer() {
        const page = document.querySelector('.libraryPage:not(.hide)');
        if (!page) return null;
        const container = page.querySelector('.itemsContainer');
        // Grid view only: list view rows are not cards.
        if (!container || !container.querySelector(':scope > .card')) return null;
        return container;
    }

    function countReactCards(container) {
        return container ? container.querySelectorAll(`:scope > .card:not(.${OWN_CARD_CLASS})`).length : 0;
    }

    function getPageSize() {
        const stored = parseInt(storageGet(`${ApiClient.getCurrentUserId()}-libraryPageSize`), 10);
        if (stored === 0) return 0; // Display settings: no paging
        return stored > 0 ? stored : 100;
    }

    // jellyfin-web 12.4 fetchGetItemsViewByType, default branch, for Series/Movies.
    function buildModernQuery(view, settings, startIndex, limit) {
        const filters = settings.Filters || {};
        const has = (list, value) => Array.isArray(list) && list.includes(value);
        const imageType = settings.ImageType || 'Primary';
        const fields = ['MediaSourceCount'];
        if (imageType === 'Primary') fields.push('PrimaryImageAspectRatio');
        const params = {
            userId: ApiClient.getCurrentUserId(),
            recursive: true,
            imageTypeLimit: 1,
            parentId: view.parentId,
            enableImageTypes: `${imageType},Backdrop`,
            fields: fields.join(','),
            sortBy: (settings.SortBy && settings.SortBy.length ? settings.SortBy : ['SortName']).join(','),
            sortOrder: settings.SortOrder || 'Ascending',
            includeItemTypes: view.itemType,
            startIndex,
            limit,
            // getFeatureFilters
            hasSubtitles: has(filters.Features, 'HasSubtitles') || undefined,
            hasTrailer: has(filters.Features, 'HasTrailer') || undefined,
            hasSpecialFeature: has(filters.Features, 'HasSpecialFeature') || undefined,
            hasThemeSong: has(filters.Features, 'HasThemeSong') || undefined,
            hasThemeVideo: has(filters.Features, 'HasThemeVideo') || undefined,
            // getEpisodeFilter (isMissing/isUnaired apply to the Episodes tab only)
            parentIndexNumber: has(filters.EpisodeFilter, 'ParentIndexNumber') ? 0 : undefined,
            // getVideoBasicFilter (IsSD wins over IsHD, as there)
            isHd: has(filters.VideoBasicFilter, 'IsSD') ? false : has(filters.VideoBasicFilter, 'IsHD') ? true : undefined,
            is4K: has(filters.VideoBasicFilter, 'Is4K') || undefined,
            is3D: has(filters.VideoBasicFilter, 'Is3D') || undefined
        };
        // The server reads genres, officialRatings and tags pipe-delimited, the rest comma-delimited.
        const lists = {
            Status: ['filters', ','], Genres: ['genres', '|'], OfficialRatings: ['officialRatings', '|'],
            Tags: ['tags', '|'], Years: ['years', ','], SeriesStatus: ['seriesStatus', ','],
            VideoTypes: ['videoTypes', ','], StudioIds: ['studioIds', ','],
            AudioLanguages: ['audioLanguages', ','], SubtitleLanguages: ['subtitleLanguages', ',']
        };
        for (const [name, [param, sep]] of Object.entries(lists)) {
            if (Array.isArray(filters[name]) && filters[name].length) params[param] = filters[name].join(sep);
        }
        // getAlphaPickerQuery
        if (settings.Alphabet) {
            if (settings.Alphabet === '#') params.nameLessThan = 'A';
            else params.nameStartsWith = settings.Alphabet;
        }
        for (const key of Object.keys(params)) {
            if (params[key] === undefined) delete params[key];
        }
        return ApiClient.getUrl('Items', params);
    }

    function resetModern() {
        modern.generation += 1;
        modern.signature = null;
        modern.reactContainer = null;
        modern.hasMore = true;
        modern.loading = false;
        modern.cards.forEach((card) => card.remove());
        modern.cards = [];
        hideLoadingIndicator();
    }

    // Our cards, in order, at the very end of React's grid.
    function placeOwnCards() {
        const container = modern.reactContainer;
        const cards = modern.cards;
        if (!container || !container.isConnected || !cards.length) return;
        const kids = container.children;
        const offset = kids.length - cards.length;
        let inPlace = offset >= 0;
        for (let i = 0; inPlace && i < cards.length; i++) {
            if (kids[offset + i] !== cards[i]) inPlace = false;
        }
        if (!inPlace) container.append(...cards);
    }

    // Our cards belong to one React page of one query. Anything React changes
    // (a sort, filter or letter, its own Next page, another library) clears them.
    function syncModernState() {
        if (!window.KefinTweaksUtils?.isModernUI?.()) return null;
        if (window.KefinTweaksConfig?.scripts?.infiniteScroll === false) return null;
        if (typeof ApiClient === 'undefined' || !window.cardBuilder?.buildCard) return null;

        const view = getModernView();
        const reactContainer = view && getModernReactContainer();
        if (!view || !reactContainer) {
            if (modern.cards.length || modern.signature) resetModern();
            return null;
        }
        const raw = storageGet(`${view.view} - ${view.parentId}`) || '';
        const signature = `${view.parentId}|${getPageSize()}|${raw}`;
        if (modern.signature !== signature || modern.reactContainer !== reactContainer) {
            resetModern();
            modern.signature = signature;
            modern.reactContainer = reactContainer;
            watchReactContainer(reactContainer);
        }
        let settings = {};
        try { settings = JSON.parse(raw || '{}') || {}; } catch (e) { settings = {}; }
        return { view, reactContainer, settings };
    }

    function modernCheck() {
        const state = syncModernState();
        if (!state || modern.loading || !modern.hasMore) return;

        const pageSize = getPageSize();
        if (pageSize === 0) { // React already shows everything
            modern.hasMore = false;
            return;
        }

        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const distanceFromBottom = document.documentElement.scrollHeight - (scrollTop + window.innerHeight);
        if (distanceFromBottom > window.innerHeight) return;

        loadMoreModern(state, pageSize);
    }

    async function loadMoreModern({ view, reactContainer, settings }, pageSize) {
        const generation = modern.generation;
        const startIndex = (settings.StartIndex || 0) + countReactCards(reactContainer) + modern.cards.length;
        const url = buildModernQuery(view, settings, startIndex, pageSize);

        modern.loading = true;
        addInfiniteScrollCSS();
        showLoadingIndicator(reactContainer);
        LOG('Modern layout: loading', { startIndex });

        try {
            const result = await ApiClient.getJSON(url);
            if (generation !== modern.generation) return; // React moved on meanwhile
            const items = result?.Items || [];
            const cardFormat = inferCardFormatFromContainer(reactContainer);
            const fragment = document.createDocumentFragment();
            items.forEach((item, index) => {
                const card = window.cardBuilder.buildCard(item, false, cardFormat);
                card.setAttribute('data-index', startIndex + index);
                card.classList.add(OWN_CARD_CLASS);
                modern.cards.push(card);
                fragment.appendChild(card);
            });
            reactContainer.appendChild(fragment);
            if (typeof window.cardBuilder.registerLazyImagesIn === 'function') {
                window.cardBuilder.registerLazyImagesIn(reactContainer);
            }
            const total = result?.TotalRecordCount;
            modern.hasMore = items.length > 0
                && (typeof total === 'number' ? startIndex + items.length < total : true);
            LOG('Modern layout: loaded', { loaded: items.length, total, hasMore: modern.hasMore });
        } catch (err) {
            ERR('Modern layout: load failed', err);
            if (generation === modern.generation) modern.hasMore = false;
        } finally {
            if (generation === modern.generation) {
                modern.loading = false;
                hideLoadingIndicator();
                // A tall screen may still be near the bottom after one page.
                setTimeout(modernCheck, 250);
            }
        }
    }

    // React swaps its cards (a new page or query) or its whole grid (while
    // loading) without the window scrolling; clear our cards at once rather
    // than on the next scroll. Settings are written before React re-renders,
    // so the check sees the new signature. Otherwise keep ours at the end.
    let reactObserver = null;
    function watchReactContainer(reactContainer) {
        if (reactObserver) reactObserver.disconnect();
        reactObserver = new MutationObserver(() => {
            if (syncModernState()) placeOwnCards();
        });
        reactObserver.observe(reactContainer, { childList: true });
        if (reactContainer.parentNode) reactObserver.observe(reactContainer.parentNode, { childList: true });
    }

    // jellyfin-web 12.4 keeps the page number in the view settings, so a
    // library opens on whatever page Next last reached -- item 101 on, with
    // the first hundred out of reach of a scroll. With infinite scroll every
    // visit starts on page 1. React's own Next still works within a visit.
    // useLocalStorage (usehooks-ts) re-reads its key on a 'local-storage'
    // event in the same tab, so a grid already drawn refetches page 1.
    let pageOneHref = null;
    function startOnPageOne() {
        if (!window.KefinTweaksUtils?.isModernUI?.()) return;
        if (window.KefinTweaksConfig?.scripts?.infiniteScroll === false) return;
        if (typeof ApiClient === 'undefined' || !ApiClient.getCurrentUserId?.()) return;
        // onViewPage can fire two or three times for one navigation.
        if (pageOneHref === window.location.href) return;
        const view = getModernView();
        if (!view) return;
        pageOneHref = window.location.href;
        const key = `${view.view} - ${view.parentId}`;
        let settings;
        try { settings = JSON.parse(storageGet(key) || 'null'); } catch (e) { return; }
        if (!settings || !(settings.StartIndex > 0)) return;
        const was = settings.StartIndex;
        settings.StartIndex = 0;
        try {
            localStorage.setItem(key, JSON.stringify(settings));
            window.dispatchEvent(new StorageEvent('local-storage', { key }));
            LOG('Modern layout: opened on page 1 instead of item', was + 1);
        } catch (e) { /* storage blocked */ }
    }

    function hookModernNavigation() {
        const utils = window.KefinTweaksUtils;
        if (!utils?.onViewPage) {
            setTimeout(hookModernNavigation, 500);
            return;
        }
        utils.onViewPage(() => {
            // Leaving a library: coming back is a new visit.
            if (!/^#\/(tv|movies)\?/.test(window.location.hash)) pageOneHref = null;
            startOnPageOne();
        });
    }
    hookModernNavigation();

    let modernScrollTimeout = null;
    function handleModernScroll() {
        if (modernScrollTimeout) clearTimeout(modernScrollTimeout);
        modernScrollTimeout = setTimeout(modernCheck, 100);
    }

    window.addEventListener('scroll', handleModernScroll, { passive: true });

    // Cleanup function
    function cleanup() {
        window.removeEventListener("scroll", handleScroll);
        if (scrollTimeout) {
            clearTimeout(scrollTimeout);
        }
        
        // Remove the CSS that hides paging controls
        const styleElement = document.getElementById('infinite-scroll-paging-hide');
        if (styleElement) {
            styleElement.remove();
            LOG('Removed CSS for paging controls');
        }
        
        // Hide and remove loading indicator
        hideLoadingIndicator();
        
        LOG('Infinite scroll cleanup complete');
    }
    
    // Cleanup on page unload
    window.addEventListener('beforeunload', cleanup);
    
    LOG('Initialized successfully');
})();
