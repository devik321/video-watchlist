// State
let videos = JSON.parse(localStorage.getItem('watchlist')) || [];
let currentFilter = 'all';
let currentCategory = 'all';
let searchQuery = '';
let currentVideoId = null;

// DOM Elements
const urlInput = document.getElementById('url-input');
const fetchBtn = document.getElementById('fetch-btn');
const previewSection = document.getElementById('preview-section');
const previewThumbnail = document.getElementById('preview-thumbnail');
const previewTitle = document.getElementById('preview-title');
const previewChannel = document.getElementById('preview-channel');
const previewDuration = document.getElementById('preview-duration');
const previewViews = document.getElementById('preview-views');
const customTitle = document.getElementById('custom-title');
const notes = document.getElementById('notes');
const categorySelect = document.getElementById('category-select');
const addVideoBtn = document.getElementById('add-video-btn');
const videoList = document.getElementById('video-list');
const searchInput = document.getElementById('search-input');
const filterBtns = document.querySelectorAll('.filter-btn');
const categoryFilter = document.getElementById('category-filter');
const playerSection = document.getElementById('player-section');
const closePlayer = document.getElementById('close-player');
const nowPlayingInfo = document.getElementById('now-playing-info');
const themeToggle = document.getElementById('theme-toggle');
const markAllWatchedBtn = document.getElementById('mark-all-watched-btn');
const clearWatchedBtn = document.getElementById('clear-watched-btn');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importFile = document.getElementById('import-file');
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

let previewData = null;

// YouTube API
let player;

// Load YouTube API
const tag = document.createElement('script');
tag.src = 'https://www.youtube.com/iframe_api';
const firstScriptTag = document.getElementsByTagName('script')[0];
firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

function onYouTubeIframeAPIReady() {
    console.log('YouTube API Ready');
}

// Initialize
function init() {
    loadTheme();
    renderVideos();
    updateStats();
    setupEventListeners();
}

function setupEventListeners() {
    fetchBtn.addEventListener('click', fetchVideoInfo);
    urlInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') fetchVideoInfo();
    });
    addVideoBtn.addEventListener('click', addVideo);
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        renderVideos();
    });
    filterBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            filterBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.dataset.filter;
            renderVideos();
        });
    });
    categoryFilter.addEventListener('change', (e) => {
        currentCategory = e.target.value;
        renderVideos();
    });
    closePlayer.addEventListener('click', closePlayerSection);
    themeToggle.addEventListener('click', toggleTheme);
    markAllWatchedBtn.addEventListener('click', markAllWatched);
    clearWatchedBtn.addEventListener('click', clearWatched);
    exportBtn.addEventListener('click', exportVideos);
    importBtn.addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', importVideos);
}

// Extract YouTube Video ID
function extractVideoId(url) {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([^&\n?#]+)/,
        /youtube\.com\/watch\?.*v=([^&\n?#]+)/
    ];
    
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

// Fetch video info using oEmbed (no API key needed)
async function fetchVideoInfo() {
    const url = urlInput.value.trim();
    if (!url) {
        showToast('Please enter a YouTube URL!', 'error');
        return;
    }

    const videoId = extractVideoId(url);
    if (!videoId) {
        showToast('Invalid YouTube URL!', 'error');
        return;
    }

    try {
        fetchBtn.disabled = true;
        fetchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Fetching...';

        // Use YouTube oEmbed API
        const response = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`);
        const data = await response.json();

        previewData = {
            videoId,
            title: data.title,
            channel: data.author_name,
            thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            embedUrl: `https://www.youtube.com/embed/${videoId}`
        };

        // Update preview
        previewThumbnail.src = previewData.thumbnail;
        previewTitle.textContent = previewData.title;
        previewChannel.textContent = previewData.channel;
        previewDuration.textContent = '⏱️ Video';
        previewViews.textContent = `👤 ${previewData.channel}`;
        previewSection.style.display = 'block';
        
        showToast('Video info fetched!');
    } catch (error) {
        showToast('Error fetching video info!', 'error');
        console.error(error);
    } finally {
        fetchBtn.disabled = false;
        fetchBtn.innerHTML = '<i class="fas fa-search"></i> Fetch Video Info';
    }
}

// Add video to watchlist
function addVideo() {
    if (!previewData) {
        showToast('Fetch video info first!', 'error');
        return;
    }

    const video = {
        id: Date.now(),
        videoId: previewData.videoId,
        title: customTitle.value.trim() || previewData.title,
        channel: previewData.channel,
        thumbnail: previewData.thumbnail,
        url: previewData.url,
        embedUrl: previewData.embedUrl,
        notes: notes.value.trim(),
        category: categorySelect.value,
        watched: false,
        addedAt: new Date().toISOString(),
        watchedAt: null
    };

    // Check for duplicates
    if (videos.some(v => v.videoId === video.videoId)) {
        showToast('This video is already in your watchlist!', 'error');
        return;
    }

    videos.unshift(video);
    saveVideos();
    renderVideos();
    updateStats();
    clearPreview();
    showToast('Video added to watchlist! 🎉');
}

// Render videos
function renderVideos() {
    let filteredVideos = [...videos];

    // Apply watched filter
    if (currentFilter === 'watched') {
        filteredVideos = filteredVideos.filter(v => v.watched);
    } else if (currentFilter === 'unwatched') {
        filteredVideos = filteredVideos.filter(v => !v.watched);
    }

    // Apply category filter
    if (currentCategory !== 'all') {
        filteredVideos = filteredVideos.filter(v => v.category === currentCategory);
    }

    // Apply search
    if (searchQuery) {
        filteredVideos = filteredVideos.filter(v =>
            v.title.toLowerCase().includes(searchQuery) ||
            v.channel.toLowerCase().includes(searchQuery) ||
            v.notes.toLowerCase().includes(searchQuery)
        );
    }

    if (filteredVideos.length === 0) {
        videoList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-play-circle"></i>
                <h3>No videos found</h3>
                <p>${videos.length === 0 ? 'Add your first video!' : 'Try a different filter'}</p>
            </div>
        `;
        return;
    }

    videoList.innerHTML = filteredVideos.map(video => `
        <div class="video-card ${video.watched ? 'watched' : ''}" data-id="${video.id}">
            <img src="${video.thumbnail}" alt="${video.title}" class="video-thumbnail" 
                 onclick="playVideo('${video.videoId}', '${escapeHtml(video.title)}', '${escapeHtml(video.channel)}')">
            <div class="video-info">
                <div class="video-title">${video.title}</div>
                <div class="video-channel">${video.channel}</div>
                <div class="video-meta">
                    <span>${getCategoryIcon(video.category)} ${video.category}</span>
                    <span>📅 ${formatDate(video.addedAt)}</span>
                    ${video.watched ? `<span>✅ Watched ${formatDate(video.watchedAt)}</span>` : '<span>⏳ To Watch</span>'}
                </div>
                <div class="video-notes">${video.notes ? `📝 ${video.notes}` : ''}</div>
            </div>
            <div class="video-actions">
                <button class="watch-btn" onclick="playVideo('${video.videoId}', '${escapeHtml(video.title)}', '${escapeHtml(video.channel)}')" title="Watch Now">
                    <i class="fas fa-play"></i>
                </button>
                <button class="${video.watched ? 'watched-btn' : ''}" 
                        onclick="toggleWatched(${video.id})" 
                        title="${video.watched ? 'Mark Unwatched' : 'Mark Watched'}">
                    <i class="fas ${video.watched ? 'fa-check-circle' : 'fa-circle'}"></i>
                </button>
                <button class="delete-btn" onclick="deleteVideo(${video.id})" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `).join('');
}

// Play video
window.playVideo = function(videoId, title, channel) {
    currentVideoId = videoId;
    playerSection.style.display = 'block';
    
    // Scroll to player
    playerSection.scrollIntoView({ behavior: 'smooth' });

    // Create or update player
    if (player) {
        player.loadVideoById(videoId);
    } else {
        player = new YT.Player('player', {
            height: '100%',
            width: '100%',
            videoId: videoId,
            playerVars: {
                autoplay: 1,
                rel: 0,
                modestbranding: 1
            },
            events: {
                onReady: () => {},
                onStateChange: onPlayerStateChange
            }
        });
    }

    // Update now playing info
    nowPlayingInfo.innerHTML = `
        <h3>${unescapeHtml(title)}</h3>
        <p>${unescapeHtml(channel)}</p>
    `;
};

// Player state change
function onPlayerStateChange(event) {
    if (event.data === YT.PlayerState.ENDED) {
        // Auto-mark as watched when video ends
        const video = videos.find(v => v.videoId === currentVideoId);
        if (video && !video.watched) {
            video.watched = true;
            video.watchedAt = new Date().toISOString();
            saveVideos();
            renderVideos();
            updateStats();
            showToast('Video marked as watched! ✅');
        }
    }
}

// Close player
function closePlayerSection() {
    playerSection.style.display = 'none';
    if (player) {
        player.stopVideo();
    }
    currentVideoId = null;
}

// Toggle watched
window.toggleWatched = function(id) {
    const video = videos.find(v => v.id === id);
    if (video) {
        video.watched = !video.watched;
        video.watchedAt = video.watched ? new Date().toISOString() : null;
        saveVideos();
        renderVideos();
        updateStats();
        showToast(video.watched ? 'Marked as watched! ✅' : 'Marked as unwatched');
    }
};

// Delete video
window.deleteVideo = function(id) {
    if (confirm('Remove this video from watchlist?')) {
        const video = videos.find(v => v.id === id);
        videos = videos.filter(v => v.id !== id);
        
        // Close player if deleted video was playing
        if (currentVideoId === video.videoId) {
            closePlayerSection();
        }
        
        saveVideos();
        renderVideos();
        updateStats();
        showToast('Video removed!');
    }
};

// Mark all watched
function markAllWatched() {
    const unwatched = videos.filter(v => !v.watched);
    if (unwatched.length === 0) {
        showToast('All videos already watched!', 'error');
        return;
    }
    
    if (confirm(`Mark all ${unwatched.length} videos as watched?`)) {
        unwatched.forEach(v => {
            v.watched = true;
            v.watchedAt = new Date().toISOString();
        });
        saveVideos();
        renderVideos();
        updateStats();
        showToast(`${unwatched.length} videos marked as watched!`);
    }
}

// Clear watched
function clearWatched() {
    const watched = videos.filter(v => v.watched);
    if (watched.length === 0) {
        showToast('No watched videos to clear!', 'error');
        return;
    }
    
    if (confirm(`Remove ${watched.length} watched videos?`)) {
        videos = videos.filter(v => !v.watched);
        saveVideos();
        renderVideos();
        updateStats();
        showToast(`${watched.length} videos removed!`);
    }
}

// Update stats
function updateStats() {
    document.getElementById('total-videos').textContent = videos.length;
    document.getElementById('watched-videos').textContent = videos.filter(v => v.watched).length;
    document.getElementById('unwatched-videos').textContent = videos.filter(v => !v.watched).length;
}

// Export/Import
function exportVideos() {
    if (videos.length === 0) {
        showToast('No videos to export!', 'error');
        return;
    }
    
    const data = {
        exportDate: new Date().toISOString(),
        totalVideos: videos.length,
        videos
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `watchlist-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Watchlist exported! 📥');
}

function importVideos(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (data.videos && Array.isArray(data.videos)) {
                if (confirm(`Import ${data.videos.length} videos?`)) {
                    let imported = 0;
                    data.videos.forEach(video => {
                        if (!videos.some(v => v.videoId === video.videoId)) {
                            videos.unshift(video);
                            imported++;
                        }
                    });
                    saveVideos();
                    renderVideos();
                    updateStats();
                    showToast(`Imported ${imported} videos! 📥`);
                }
            }
        } catch (error) {
            showToast('Invalid file format!', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// Theme
function toggleTheme() {
    const html = document.documentElement;
    const current = html.getAttribute('data-theme');
    const newTheme = current === 'dark' ? '' : 'dark';
    html.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    const icon = themeToggle.querySelector('i');
    icon.className = newTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
}

function loadTheme() {
    const saved = localStorage.getItem('theme');
    if (saved) {
        document.documentElement.setAttribute('data-theme', saved);
        const icon = themeToggle.querySelector('i');
        icon.className = saved === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
}

// Utilities
function saveVideos() {
    localStorage.setItem('watchlist', JSON.stringify(videos));
}

function clearPreview() {
    previewSection.style.display = 'none';
    previewData = null;
    urlInput.value = '';
    customTitle.value = '';
    notes.value = '';
}

function formatDate(date) {
    return new Date(date).toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: 'numeric'
    });
}

function getCategoryIcon(category) {
    const icons = {
        tutorial: '📚',
        music: '🎵',
        entertainment: '🎬',
        educational: '🎓',
        tech: '💻',
        gaming: '🎮',
        other: '📌',
        uncategorized: '📁'
    };
    return icons[category] || '📁';
}

function escapeHtml(text) {
    return text.replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/`/g, '\\`');
}

function unescapeHtml(text) {
    return text.replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\`/g, '`');
}

function showToast(message, type = 'success') {
    toastMessage.textContent = message;
    toast.style.background = type === 'error' ? '#d63031' : '#00b894';
    toast.classList.add('show');
    clearTimeout(toast.timeout);
    toast.timeout = setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}

// Initialize
init();