// Global Application State
let appState = {
    releases: [],
    selectedUpdate: null,
    activeFilter: 'all',
    searchQuery: ''
};

// SVG Circle Meter Circumference for character progress ring
// Radius r=14. Circumference = 2 * pi * r = 87.964
const RING_CIRCUMFERENCE = 2 * Math.PI * 14;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshSpinner = document.getElementById('refresh-spinner');
const searchInput = document.getElementById('search-input');
const filterTagsContainer = document.getElementById('type-filters');
const releasesFeed = document.getElementById('releases-feed');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const retryBtn = document.getElementById('retry-btn');

// Stats Elements
const statTotal = document.querySelector('#stat-total .stat-value');
const statFeatures = document.querySelector('#stat-features .stat-value');
const statAnnouncements = document.querySelector('#stat-announcements .stat-value');
const statBreaking = document.querySelector('#stat-breaking .stat-value');

// Composer Elements
const composerEmptyPrompt = document.getElementById('composer-empty-prompt');
const composerForm = document.getElementById('composer-form');
const selectedDateEl = document.getElementById('selected-date');
const selectedBadgeEl = document.getElementById('selected-badge');
const selectedExcerptEl = document.getElementById('selected-excerpt');
const tweetMockText = document.getElementById('tweet-mock-text');
const tweetTextarea = document.getElementById('tweet-textarea');
const charProgress = document.getElementById('char-progress');
const charCountText = document.getElementById('char-count-text');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const tweetSubmitBtn = document.getElementById('tweet-submit-btn');

// Init progress ring stroke-dasharray
if (charProgress) {
    charProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
    charProgress.style.strokeDashoffset = RING_CIRCUMFERENCE;
}

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
    // Fetch initial release notes
    loadReleaseNotes();

    // Event Listeners
    refreshBtn.addEventListener('click', loadReleaseNotes);
    retryBtn.addEventListener('click', loadReleaseNotes);
    searchInput.addEventListener('input', handleSearchInput);
    
    // Filters Event Delegation
    filterTagsContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-tag')) {
            document.querySelectorAll('.filter-tag').forEach(tag => tag.classList.remove('active'));
            e.target.classList.add('active');
            appState.activeFilter = e.target.getAttribute('data-type');
            renderFeed();
        }
    });

    // Textarea Changes
    tweetTextarea.addEventListener('input', handleTweetTextareaInput);

    // Copy Button
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);

    // Tweet Submit
    tweetSubmitBtn.addEventListener('click', submitTweet);
});

// Fetch and Load Release Notes
async function loadReleaseNotes() {
    // Show Loading Animation
    refreshSpinner.classList.add('spin');
    refreshBtn.disabled = true;
    loadingState.classList.remove('hidden');
    errorState.classList.add('hidden');
    emptyState.classList.add('hidden');
    releasesFeed.innerHTML = '';
    
    try {
        const response = await fetch('/api/releases');
        if (!response.ok) {
            throw new Error(`Server returned HTTP status ${response.status}`);
        }
        
        const jsonResponse = await response.json();
        if (jsonResponse.status === 'success') {
            appState.releases = jsonResponse.data;
            calculateStats();
            renderFeed();
        } else {
            throw new Error(jsonResponse.message || 'Unknown server error');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        errorMessage.innerText = error.message;
        errorState.classList.remove('hidden');
    } finally {
        // Stop Spinner and Loading Overlays
        refreshSpinner.classList.remove('spin');
        refreshBtn.disabled = false;
        loadingState.classList.add('hidden');
    }
}

// Calculate Feed Statistics
function calculateStats() {
    let total = 0;
    let features = 0;
    let announcements = 0;
    let breaking = 0;

    appState.releases.forEach(day => {
        day.updates.forEach(update => {
            total++;
            const typeLower = update.type.toLowerCase();
            if (typeLower.includes('feature')) features++;
            else if (typeLower.includes('announcement')) announcements++;
            else if (typeLower.includes('breaking')) breaking++;
        });
    });

    statTotal.innerText = total;
    statFeatures.innerText = features;
    statAnnouncements.innerText = announcements;
    statBreaking.innerText = breaking;
}

// Helper to strip HTML tags from content string
function stripHtml(html) {
    let doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || "";
}

// Render feed list on screen
function renderFeed() {
    releasesFeed.innerHTML = '';
    let renderedCount = 0;

    // Filter lists
    appState.releases.forEach((day, dayIndex) => {
        // Filter updates in this day
        const filteredUpdates = day.updates.filter(update => {
            // Type Match
            const matchesType = appState.activeFilter === 'all' || 
                update.type.toLowerCase() === appState.activeFilter.toLowerCase();
            
            // Search Match
            const textToSearch = `${update.type} ${day.date} ${stripHtml(update.content)}`.toLowerCase();
            const matchesSearch = textToSearch.includes(appState.searchQuery.toLowerCase());
            
            return matchesType && matchesSearch;
        });

        // If no matching updates for this day, skip rendering this day node
        if (filteredUpdates.length === 0) return;

        renderedCount += filteredUpdates.length;

        // Render Day Timeline Block
        const dayBlock = document.createElement('div');
        dayBlock.className = 'date-group';
        
        // Timeline date header
        const dayHeader = document.createElement('div');
        dayHeader.className = 'date-header';
        
        const dot = document.createElement('div');
        dot.className = 'timeline-dot';
        
        const dateTitle = document.createElement('h3');
        dateTitle.className = 'date-title';
        dateTitle.innerText = day.date;
        
        // Add alternate link if exists
        if (day.link) {
            const dateLink = document.createElement('a');
            dateLink.className = 'date-link';
            dateLink.href = day.link;
            dateLink.target = '_blank';
            dateLink.title = 'View Official Release Notes';
            dateLink.innerHTML = `
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                    <polyline points="15 3 21 3 21 9"></polyline>
                    <line x1="10" y1="14" x2="21" y2="3"></line>
                </svg>
            `;
            dayHeader.appendChild(dateLink);
        }

        dayHeader.appendChild(dot);
        dayHeader.appendChild(dateTitle);
        dayBlock.appendChild(dayHeader);

        // Render Cards inside Day block
        filteredUpdates.forEach((update, updateIndex) => {
            const card = document.createElement('div');
            
            // Highlight selected card
            const isSelected = appState.selectedUpdate && 
                appState.selectedUpdate.id === day.id && 
                appState.selectedUpdate.index === updateIndex;
                
            card.className = `update-card ${isSelected ? 'selected' : ''}`;
            
            // Generate a unique ID for tests
            card.id = `card-${dayIndex}-${updateIndex}`;
            
            // Badge Type Class
            let badgeClass = 'badge-fallback';
            const typeLower = update.type.toLowerCase();
            if (typeLower.includes('feature')) badgeClass = 'badge-feature';
            else if (typeLower.includes('announcement')) badgeClass = 'badge-announcement';
            else if (typeLower.includes('breaking')) badgeClass = 'badge-breaking';
            else if (typeLower.includes('change')) badgeClass = 'badge-change';
            else if (typeLower.includes('issue')) badgeClass = 'badge-issue';
            
            card.innerHTML = `
                <div class="card-header">
                    <span class="badge ${badgeClass}">${update.type}</span>
                    <span class="card-action-hint">
                        <span>Draft Tweet</span>
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="5" y1="12" x2="19" y2="12"></line>
                            <polyline points="12 5 19 12 12 19"></polyline>
                        </svg>
                    </span>
                </div>
                <div class="card-content">
                    ${update.content}
                </div>
            `;

            // Selection Handler
            card.addEventListener('click', () => {
                selectUpdateForTweet(update, updateIndex, day);
            });

            dayBlock.appendChild(card);
        });

        releasesFeed.appendChild(dayBlock);
    });

    // Toggle Empty State
    if (renderedCount === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
    }
}

// Select an update to compose a Tweet
function selectUpdateForTweet(update, index, day) {
    appState.selectedUpdate = {
        update: update,
        index: index,
        day: day,
        id: day.id
    };

    // Remove active select from other cards and add to clicked
    document.querySelectorAll('.update-card').forEach(card => card.classList.remove('selected'));
    
    // Re-render feed is expensive just to set active class, so we target the selected class directly
    // Find all rendered cards to highlight the selected card
    const allCards = document.querySelectorAll('.update-card');
    allCards.forEach(c => {
        c.classList.remove('selected');
    });
    
    // Find matching card and select it
    const cards = document.getElementsByClassName('update-card');
    for (let c of cards) {
        // If content matches or element was clicked
        if (c.querySelector('.card-content').innerHTML.includes(update.content)) {
            c.classList.add('selected');
        }
    }

    // Reveal Composer form
    composerEmptyPrompt.classList.add('hidden');
    composerForm.classList.remove('hidden');

    // Populate metadata
    selectedDateEl.innerText = day.date;
    selectedBadgeEl.innerText = update.type;
    
    // Apply type styling to selected badge
    selectedBadgeEl.className = 'badge';
    const typeLower = update.type.toLowerCase();
    if (typeLower.includes('feature')) selectedBadgeEl.classList.add('badge-feature');
    else if (typeLower.includes('announcement')) selectedBadgeEl.classList.add('badge-announcement');
    else if (typeLower.includes('breaking')) selectedBadgeEl.classList.add('badge-breaking');
    else if (typeLower.includes('change')) selectedBadgeEl.classList.add('badge-change');
    else if (typeLower.includes('issue')) selectedBadgeEl.classList.add('badge-issue');
    else selectedBadgeEl.classList.add('badge-fallback');

    const cleanText = stripHtml(update.content).trim();
    selectedExcerptEl.innerText = cleanText;

    // Generate Tweet Draft
    generateTweetDraft(update.type, day.date, cleanText, day.link);
}

// Generate an optimal default tweet within character limits
function generateTweetDraft(type, date, text, link) {
    // Basic elements
    const header = `📢 BigQuery ${type} (${date}):\n"`;
    const hashtags = `"\n\n#BigQuery #GoogleCloud`;
    const readMore = link ? `\nRead more: ${link}` : '';
    
    // Available space for the core text: 280 - header length - hashtags length - link length
    const allowedLength = 288 - 8 /* X character adjustment margin */ - header.length - hashtags.length - readMore.length;
    
    let excerpt = text;
    if (text.length > allowedLength) {
        excerpt = text.substring(0, allowedLength - 3) + '...';
    }

    const tweetText = `${header}${excerpt}${hashtags}${readMore}`;
    
    tweetTextarea.value = tweetText;
    updateTweetCounterAndPreview(tweetText);
}

// Handle real-time text input
function handleTweetTextareaInput(e) {
    updateTweetCounterAndPreview(e.target.value);
}

// Update Tweet Live Preview and Character Meter Circle
function updateTweetCounterAndPreview(text) {
    tweetMockText.innerText = text || "Drafting tweet...";
    
    const len = text.length;
    const remaining = 280 - len;
    
    // Update numerical counter text
    charCountText.innerText = remaining;
    
    // Ring progress logic
    const pct = Math.min(len / 280, 1);
    const offset = RING_CIRCUMFERENCE - (pct * RING_CIRCUMFERENCE);
    charProgress.style.strokeDashoffset = offset;
    
    // Visual indicators for lengths
    charCountText.className = 'char-count-value';
    if (remaining < 0) {
        charCountText.classList.add('danger');
        charProgress.style.stroke = '#ff3838'; // red
        tweetSubmitBtn.disabled = true;
    } else if (remaining <= 30) {
        charCountText.classList.add('warning');
        charProgress.style.stroke = '#ff9f43'; // yellow
        tweetSubmitBtn.disabled = false;
    } else {
        charProgress.style.stroke = '#00f2fe'; // cyan
        tweetSubmitBtn.disabled = false;
    }
}

// Copy Tweet text and link to Clipboard
function copyTweetToClipboard() {
    const text = tweetTextarea.value;
    if (!text) return;
    
    navigator.clipboard.writeText(text).then(() => {
        const prevText = copyTweetBtn.innerText;
        copyTweetBtn.innerText = 'Copied! ✓';
        copyTweetBtn.classList.add('btn-primary');
        
        setTimeout(() => {
            copyTweetBtn.innerText = prevText;
            copyTweetBtn.classList.remove('btn-primary');
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}

// Launch Twitter / X Web Intent
function submitTweet() {
    const text = tweetTextarea.value;
    if (!text) return;
    
    if (text.length > 280) {
        alert("Your tweet exceeds the 280-character limit.");
        return;
    }

    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
}

// Search debounce handler
let searchTimeout;
function handleSearchInput(e) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        appState.searchQuery = e.target.value;
        renderFeed();
    }, 250);
}
