console.log("FocusFlow content script loaded - Universal Mode");

// Professional color scheme
const COLORS = {
    primary: '#2563eb',    // Professional blue
    secondary: '#64748b',  // Muted slate
    success: '#10b981',    // Emerald green
    danger: '#ef4444',     // Red
    warning: '#f59e0b',    // Amber
    background: '#ffffff',
    text: '#1e293b',
    border: '#e2e8f0'
};

// FIXED: More specific selectors that won't break YouTube UI
const youtubeSelectors = [
    "ytd-rich-grid-renderer", // Homepage recommendations
    "#related", // Related videos sidebar
    "ytd-watch-next-secondary-results-renderer", // Next videos
    "ytd-reel-shelf-renderer", // Shorts shelf
    "[is-shorts]", // Shorts player
    "#comments ytd-item-section-renderer" // Comments section
];

let floatingTimer = null;
let notesButton = null;
let notesPopup = null;
let aiSidebar = null;
let isResizing = false;
let isYouTube = window.location.hostname.includes('youtube.com');

// Initialize on ALL websites
function initialize() {
    console.log("🎯 FocusFlow initializing on:", window.location.hostname);
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAfterLoad);
    } else {
        initAfterLoad();
    }
}

function initAfterLoad() {
    // Load settings and check what to show
    chrome.storage.sync.get([
        'youtubeFocusEnabled', 
        'universalNotesEnabled', 
        'universalTimerEnabled',
        'hideYouTubeComments'
    ], (settings) => {
        console.log("✅ Settings loaded:", settings);
        
        // YouTube-specific features
        if (isYouTube) {
            // Always show notes button on YouTube watch pages
            if (window.location.pathname === '/watch') {
                console.log("📹 YouTube watch page detected - showing notes button");
                createNotesButton();
            }
            
            // Apply YouTube focus mode if enabled
            if (settings.youtubeFocusEnabled) {
                setTimeout(() => applyYouTubeFocus(true), 1000);
            }
            
            // Hide YouTube comments if enabled (default: true)
            const hideComments = settings.hideYouTubeComments !== false; // Default to true
            console.log("💬 Hide comments setting:", hideComments);
            if (hideComments) {
                // Apply multiple times to ensure it works
                setTimeout(() => toggleYouTubeComments(true), 500);
                setTimeout(() => toggleYouTubeComments(true), 1500);
                setTimeout(() => toggleYouTubeComments(true), 3000);
            }
            
            // Show timer on YouTube if enabled
            if (settings.universalTimerEnabled) {
                console.log("⏱️ Creating timer on YouTube");
                createFloatingTimer();
            }
        } else {
            // Non-YouTube sites - show if explicitly enabled
            console.log("🌐 Non-YouTube site:", window.location.hostname);
            
            if (settings.universalNotesEnabled) {
                console.log("📝 Creating notes button (universal mode)");
                setTimeout(() => createNotesButton(), 500);
            }
            
            if (settings.universalTimerEnabled) {
                console.log("⏱️ Creating timer (universal mode)");
                setTimeout(() => createFloatingTimer(), 500);
            }
        }
    });
}

// CONSOLIDATED MESSAGE LISTENER - Handles all popup messages
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log("📨 Message received:", request.action);
    
    switch (request.action) {
        case 'toggleUniversalNotes':
            console.log("📝 Toggle notes:", request.enabled);
            if (request.enabled) {
                createNotesButton();
                console.log("✅ Notes button created");
            } else if (notesButton) {
                notesButton.remove();
                notesButton = null;
                console.log("❌ Notes button removed");
            }
            sendResponse({success: true});
            break;
            
        case 'toggleUniversalTimer':
            console.log("⏱️ Toggle timer:", request.enabled);
            if (request.enabled) {
                createFloatingTimer();
                console.log("✅ Timer created");
            } else if (floatingTimer) {
                floatingTimer.remove();
                floatingTimer = null;
                console.log("❌ Timer removed");
            }
            sendResponse({success: true});
            break;
            
        case 'startTimer':
            console.log("▶️ Start timer:", request.duration, "minutes");
            if (!floatingTimer) {
                createFloatingTimer();
            }
            sendResponse({success: true});
            break;
            
        case 'applyYouTubeFocus':
        case 'toggleYouTubeFocus':
            applyYouTubeFocus(request.enabled);
            sendResponse({success: true});
            break;
            
        case 'openAiSidebar':
            console.log("🧠 Opening AI Sidebar");
            openAiSidebar();
            sendResponse({success: true});
            break;
            
        case 'toggleYouTubeComments':
            console.log("💬 Toggle YouTube Comments:", request.hide);
            toggleYouTubeComments(request.hide);
            sendResponse({success: true});
            break;
            
        case 'showFloatingTimer':
            createFloatingTimer();
            sendResponse({success: true});
            break;
            
        case 'showNotesPopup':
            showNotesPopup();
            sendResponse({success: true});
            break;
            
        default:
            sendResponse({success: true});
    }
    
    return true; // Keep channel open for async response
});

// FIXED: Better YouTube focus mode
function applyYouTubeFocus(enabled) {
    console.log("Applying YouTube focus:", enabled);
    
    if (!enabled) {
        youtubeSelectors.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(element => {
                element.style.display = '';
            });
        });
        return;
    }
    
    youtubeSelectors.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
            if (element.offsetParent !== null) {
                element.style.display = 'none';
            }
        });
    });
    
    setTimeout(() => {
        const shortsLinks = document.querySelectorAll('a[href="/shorts"], a[href^="/shorts?"]');
        shortsLinks.forEach(link => {
            const section = link.closest('ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer');
            if (section) {
                section.style.display = 'none';
            }
        });
    }, 2000);
    
    console.log("✅ YouTube focus mode applied safely");
}

// NEW: Toggle YouTube Comments
function toggleYouTubeComments(hide) {
    console.log("💬 Toggling YouTube comments:", hide ? "HIDE" : "SHOW");
    
    if (!isYouTube) {
        console.log("⚠️ Not on YouTube, skipping comments toggle");
        return;
    }
    
    // Target YouTube comments section
    const commentsSelector = '#comments, ytd-comments#comments';
    
    function applyCommentsVisibility() {
        const commentsSection = document.querySelector(commentsSelector);
        
        if (commentsSection) {
            if (hide) {
                commentsSection.style.display = 'none';
                console.log("✅ Comments hidden");
            } else {
                commentsSection.style.display = '';
                console.log("✅ Comments shown");
            }
        } else {
            console.log("⚠️ Comments section not found yet");
        }
    }
    
    // Apply immediately
    applyCommentsVisibility();
    
    // Re-apply after delay (for dynamic loading)
    setTimeout(applyCommentsVisibility, 1000);
    setTimeout(applyCommentsVisibility, 2000);
    
    // Watch for new comments sections being added
    const observer = new MutationObserver(() => {
        applyCommentsVisibility();
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
    
    // Store observer to disconnect later if needed
    if (!window.focusflowCommentsObserver) {
        window.focusflowCommentsObserver = observer;
    }
}

// FIXED: Professional floating timer
function createFloatingTimer() {
    if (floatingTimer) {
        floatingTimer.remove();
        floatingTimer = null;
    }
    
    floatingTimer = document.createElement('div');
    floatingTimer.className = 'focusflow-floating-timer';
    
    floatingTimer.style.cssText = `
        position: fixed !important;
        top: 100px !important;
        right: 20px !important;
        z-index: 10000 !important;
        background: ${COLORS.background} !important;
        border-radius: 12px !important;
        padding: 0 !important;
        box-shadow: 0 20px 40px rgba(0,0,0,0.15) !important;
        font-family: 'Segoe UI', system-ui, sans-serif !important;
        width: 280px !important;
        border: 1px solid ${COLORS.border} !important;
        font-size: 14px !important;
        color: ${COLORS.text} !important;
        overflow: hidden !important;
    `;
    
    floatingTimer.innerHTML = `
        <div class="timer-header" style="display: flex; justify-content: space-between; align-items: center; padding: 16px; background: ${COLORS.primary}; color: white; cursor: move;">
            <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-weight: 600; font-size: 14px;">⏱️ Focus Timer</span>
            </div>
            <button class="timer-close" style="background: rgba(255,255,255,0.2); border: none; color: white; border-radius: 6px; width: 28px; height: 28px; cursor: pointer; font-size: 16px; display: flex; align-items: center; justify-content: center;">×</button>
        </div>
        <div style="padding: 20px;">
            <div class="timer-display" style="font-size: 42px; font-weight: 700; text-align: center; margin: 15px 0; color: ${COLORS.primary}; font-family: 'SF Mono', monospace; letter-spacing: 2px;">25:00</div>
            <div class="timer-controls" style="display: flex; gap: 10px; margin-bottom: 20px;">
                <button class="timer-btn start-btn" style="flex: 2; padding: 12px; border: none; border-radius: 8px; cursor: pointer; background: ${COLORS.primary}; color: white; font-weight: 600; font-size: 14px; transition: all 0.2s;">Start</button>
                <button class="timer-btn reset-btn" style="flex: 1; padding: 12px; border: 1px solid ${COLORS.border}; border-radius: 8px; cursor: pointer; background: white; color: ${COLORS.text}; font-weight: 600; font-size: 14px; transition: all 0.2s;">Reset</button>
            </div>
            <div class="timer-settings" style="display: flex; align-items: center; gap: 10px; font-size: 13px; color: ${COLORS.secondary};">
                <span>Duration:</span>
                <input type="number" class="timer-input" min="1" max="120" value="25" style="width: 60px; padding: 8px; border: 1px solid ${COLORS.border}; border-radius: 6px; text-align: center; font-size: 13px;">
                <span>minutes</span>
            </div>
        </div>
    `;
    
    document.body.appendChild(floatingTimer);
    
    // Timer functionality
    let timeLeft = 25 * 60;
    let isRunning = false;
    let timerInterval;
    
    const timerDisplay = floatingTimer.querySelector('.timer-display');
    const startBtn = floatingTimer.querySelector('.start-btn');
    const resetBtn = floatingTimer.querySelector('.reset-btn');
    const timerInput = floatingTimer.querySelector('.timer-input');
    const closeBtn = floatingTimer.querySelector('.timer-close');
    
    function updateDisplay() {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        timerDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        // Update document title when running
        if (isRunning) {
            document.title = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')} - FocusFlow`;
        } else if (document.title.startsWith('0')) {
            document.title = document.title.replace(/^\d{2}:\d{2} - FocusFlow - /, '');
        }
    }
    
    function startTimer() {
        if (isRunning) return;
        isRunning = true;
        startBtn.textContent = 'Pause';
        startBtn.style.background = COLORS.warning;
        
        timerInterval = setInterval(() => {
            timeLeft--;
            updateDisplay();
            
            if (timeLeft <= 0) {
                clearInterval(timerInterval);
                isRunning = false;
                startBtn.textContent = 'Start';
                startBtn.style.background = COLORS.primary;
                showNotification('🎯 Timer completed! Time for a break.');
                document.title = document.title.replace(/^\d{2}:\d{2} - FocusFlow - /, '');
            }
        }, 1000);
    }
    
    function pauseTimer() {
        clearInterval(timerInterval);
        isRunning = false;
        startBtn.textContent = 'Start';
        startBtn.style.background = COLORS.primary;
        document.title = document.title.replace(/^\d{2}:\d{2} - FocusFlow - /, '');
    }
    
    function resetTimer() {
        clearInterval(timerInterval);
        isRunning = false;
        const newDuration = parseInt(timerInput.value);
        if (newDuration >= 1 && newDuration <= 120) {
            timeLeft = newDuration * 60;
            updateDisplay();
            chrome.storage.sync.set({timerDuration: newDuration});
        }
        startBtn.textContent = 'Start';
        startBtn.style.background = COLORS.primary;
        document.title = document.title.replace(/^\d{2}:\d{2} - FocusFlow - /, '');
    }
    
    startBtn.addEventListener('click', () => {
        if (isRunning) {
            pauseTimer();
        } else {
            startTimer();
        }
    });
    
    resetBtn.addEventListener('click', resetTimer);
    
    timerInput.addEventListener('change', () => {
        const newDuration = parseInt(timerInput.value);
        if (newDuration >= 1 && newDuration <= 120) {
            timeLeft = newDuration * 60;
            updateDisplay();
            chrome.storage.sync.set({timerDuration: newDuration});
        }
    });
    
    closeBtn.addEventListener('click', () => {
        if (isRunning) {
            pauseTimer();
        }
        floatingTimer.remove();
        floatingTimer = null;
        document.title = document.title.replace(/^\d{2}:\d{2} - FocusFlow - /, '');
    });
    
    updateDisplay();
    makeDraggable(floatingTimer);
}

// FIXED: Professional notes button
function createNotesButton() {
    if (notesButton) {
        notesButton.remove();
    }
    
    notesButton = document.createElement('button');
    notesButton.id = 'focusflow-notes-button';
    notesButton.innerHTML = '📝 Notes';
    
    // Check if AI sidebar is open and position accordingly
    const isAiOpen = aiSidebar && aiSidebar.style.display !== 'none';
    const position = isAiOpen ? 'left: 20px !important;' : 'right: 20px !important;';
    
    notesButton.style.cssText = `
        position: fixed !important;
        top: 80px !important;
        ${position}
        z-index: 9999 !important;
        background: ${COLORS.primary} !important;
        color: white !important;
        border: none !important;
        border-radius: 8px !important;
        padding: 12px 20px !important;
        font-family: 'Segoe UI', system-ui, sans-serif !important;
        font-size: 14px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
        box-shadow: 0 8px 24px rgba(37, 99, 235, 0.3) !important;
        transition: all 0.2s ease !important;
    `;
    
    notesButton.addEventListener('mouseenter', () => {
        notesButton.style.transform = 'translateY(-2px)';
        notesButton.style.boxShadow = '0 12px 28px rgba(37, 99, 235, 0.4)';
    });
    
    notesButton.addEventListener('mouseleave', () => {
        notesButton.style.transform = 'translateY(0)';
        notesButton.style.boxShadow = '0 8px 24px rgba(37, 99, 235, 0.3)';
    });
    
    notesButton.onclick = showNotesPopup;
    document.body.appendChild(notesButton);
    console.log("✅ Professional notes button created");
}

// FIXED: Professional, draggable, resizable notes popup
function showNotesPopup() {
    if (notesButton) {
        notesButton.style.display = 'none';
    }
    
    if (notesPopup) {
        notesPopup.remove();
        notesPopup = null;
        if (notesButton) notesButton.style.display = 'block';
        return;
    }
    
    notesPopup = document.createElement('div');
    notesPopup.className = 'focusflow-notes-popup';
    
    notesPopup.style.cssText = `
        position: fixed !important;
        top: 120px !important;
        right: 20px !important;
        z-index: 9998 !important;
        width: 400px !important;
        height: 500px !important;
        background: ${COLORS.background} !important;
        border-radius: 12px !important;
        box-shadow: 0 20px 40px rgba(0,0,0,0.15) !important;
        font-family: 'Segoe UI', system-ui, sans-serif !important;
        overflow: hidden !important;
        border: 1px solid ${COLORS.border} !important;
        display: flex !important;
        flex-direction: column !important;
        resize: both !important;
        min-width: 350px !important;
        min-height: 400px !important;
        max-width: 90vw !important;
        max-height: 80vh !important;
    `;
    
    notesPopup.innerHTML = `
        <div class="notes-header" style="padding: 16px; background: ${COLORS.primary}; color: white; display: flex; justify-content: space-between; align-items: center; cursor: move; user-select: none;">
            <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-weight: 600; font-size: 15px;">📝 ${isYouTube ? 'Video' : 'Page'} Notes</span>
                <span class="video-title" style="font-size: 12px; opacity: 0.9; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"></span>
            </div>
            <div style="display: flex; gap: 8px;">
                <button class="resize-handle" style="background: rgba(255,255,255,0.2); border: none; color: white; border-radius: 4px; width: 24px; height: 24px; cursor: nwse-resize; font-size: 12px; display: flex; align-items: center; justify-content: center;">↘️</button>
                <button class="notes-close" style="background: rgba(255,255,255,0.2); border: none; color: white; border-radius: 6px; width: 28px; height: 28px; cursor: pointer; font-size: 16px; display: flex; align-items: center; justify-content: center;">×</button>
            </div>
        </div>
        <div class="notes-content" style="flex: 1; display: flex; flex-direction: column; padding: 0; overflow: hidden;">
            <div style="padding: 16px; border-bottom: 1px solid ${COLORS.border};">
                <textarea placeholder="Write your notes here... (Markdown supported)" rows="4" style="width: 100%; padding: 12px; border: 1px solid ${COLORS.border}; border-radius: 8px; resize: vertical; min-height: 80px; font-family: inherit; font-size: 14px; line-height: 1.5; box-sizing: border-box;"></textarea>
                <div class="notes-actions" style="display: flex; gap: 10px; margin-top: 12px;">
                    <button class="save-note" style="flex: 2; padding: 10px 16px; border: none; border-radius: 8px; cursor: pointer; background: ${COLORS.primary}; color: white; font-weight: 600; font-size: 13px; transition: all 0.2s;">💾 Save Note</button>
                    <button class="clear-notes" style="flex: 1; padding: 10px 16px; border: 1px solid ${COLORS.border}; border-radius: 8px; cursor: pointer; background: white; color: ${COLORS.text}; font-weight: 600; font-size: 13px; transition: all 0.2s;">🗑️ Clear</button>
                </div>
            </div>
            <div class="export-section" style="padding: 12px 16px; border-bottom: 1px solid ${COLORS.border}; background: #f8fafc;">
                <button class="export-txt" style="width: 100%; padding: 10px 16px; background: ${COLORS.success}; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 13px; transition: all 0.2s;">📄 Export Notes as TXT</button>
            </div>
            <div class="saved-notes" style="flex: 1; display: flex; flex-direction: column; overflow: hidden;">
                <div style="padding: 12px 16px; border-bottom: 1px solid ${COLORS.border}; background: #f8fafc;">
                    <h4 style="margin: 0; font-size: 14px; color: ${COLORS.text}; font-weight: 600;">Saved Notes</h4>
                </div>
                <div class="notes-list" style="flex: 1; overflow-y: auto; padding: 0;"></div>
            </div>
        </div>
    `;
    
    document.body.appendChild(notesPopup);
    
    const textarea = notesPopup.querySelector('textarea');
    const saveBtn = notesPopup.querySelector('.save-note');
    const clearBtn = notesPopup.querySelector('.clear-notes');
    const closeBtn = notesPopup.querySelector('.notes-close');
    const notesList = notesPopup.querySelector('.notes-list');
    const exportTxtBtn = notesPopup.querySelector('.export-txt');
    const videoTitleSpan = notesPopup.querySelector('.video-title');
    const resizeHandle = notesPopup.querySelector('.resize-handle');
    
    // Set page/video title
    let pageTitle;
    if (isYouTube) {
        pageTitle = document.querySelector('h1.ytd-watch-metadata, yt-formatted-string.style-scope.ytd-watch-metadata')?.textContent || document.title;
    } else {
        pageTitle = document.title || window.location.hostname;
    }
    videoTitleSpan.textContent = pageTitle.length > 30 ? pageTitle.substring(0, 30) + '...' : pageTitle;
    
    // FIXED: Load existing notes
    loadNotes(notesList);
    
    saveBtn.addEventListener('click', () => {
        const content = textarea.value.trim();
        if (content) {
            saveNote(content, () => {
                // Callback after save completes
                textarea.value = '';
                loadNotes(notesList);
            });
        } else {
            showNotification('⚠️ Please write something first!');
        }
    });
    
    clearBtn.addEventListener('click', () => {
        textarea.value = '';
    });
    
    closeBtn.addEventListener('click', () => {
        notesPopup.remove();
        notesPopup = null;
        if (notesButton) notesButton.style.display = 'block';
    });
    
    exportTxtBtn.addEventListener('click', exportNotesAsTxt);
    
    // Make draggable and resizable
    makeDraggable(notesPopup);
    makeResizable(notesPopup, resizeHandle);
}

// FIXED: Load notes function
function loadNotes(notesList) {
    const pageId = getPageId();
    const storageKey = `notes_${pageId}`;
    
    chrome.storage.sync.get([storageKey], (result) => {
        const notes = result[storageKey] || [];
        
        notesList.innerHTML = '';
        
        if (notes.length === 0) {
            notesList.innerHTML = `
                <div style="padding: 40px 20px; text-align: center; color: ${COLORS.secondary}; font-style: italic; font-size: 14px;">
                    No notes yet. Start typing above to add your first note!
                </div>
            `;
            return;
        }
        
        notes.forEach((note, index) => {
            const noteElement = document.createElement('div');
            noteElement.style.cssText = `
                padding: 16px;
                border-bottom: 1px solid ${COLORS.border};
                background: white;
                transition: background-color 0.2s;
            `;
            
            noteElement.innerHTML = `
                <div style="margin-bottom: 8px; font-size: 14px; line-height: 1.5; color: ${COLORS.text}; white-space: pre-wrap;">${note.content}</div>
                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: ${COLORS.secondary};">
                    <span>${new Date(note.timestamp).toLocaleTimeString()}</span>
                    <button class="delete-note" data-index="${index}" style="background: ${COLORS.danger}; color: white; border: none; border-radius: 4px; padding: 4px 8px; font-size: 10px; cursor: pointer; font-weight: 500;">Delete</button>
                </div>
            `;
            
            notesList.appendChild(noteElement);
        });
        
        // Add delete event listeners
        notesList.querySelectorAll('.delete-note').forEach(btn => {
            btn.addEventListener('click', function() {
                const index = parseInt(this.getAttribute('data-index'));
                deleteNote(index, notesList);
            });
        });
    });
}

// FIXED: Save note function with callback
function saveNote(content, callback) {
    const pageId = getPageId();
    const storageKey = `notes_${pageId}`;
    const timestamp = new Date().toISOString();
    
    let pageTitle;
    if (isYouTube) {
        pageTitle = document.querySelector('h1.ytd-watch-metadata, yt-formatted-string.style-scope.ytd-watch-metadata')?.textContent || document.title;
    } else {
        pageTitle = document.title || window.location.hostname;
    }
    
    chrome.storage.sync.get([storageKey], (result) => {
        const notes = result[storageKey] || [];
        
        notes.push({
            content: content,
            timestamp: timestamp,
            pageUrl: window.location.href,
            pageTitle: pageTitle
        });
        
        chrome.storage.sync.set({[storageKey]: notes}, () => {
            console.log('✅ Note saved successfully');
            showNotification('✅ Note saved!');
            
            // Call callback after save completes
            if (callback) {
                callback();
            }
        });
    });
}

// FIXED: Delete note function
function deleteNote(index, notesList) {
    const pageId = getPageId();
    const storageKey = `notes_${pageId}`;
    
    chrome.storage.sync.get([storageKey], (result) => {
        const notes = result[storageKey] || [];
        
        if (index >= 0 && index < notes.length) {
            notes.splice(index, 1);
            chrome.storage.sync.set({[storageKey]: notes}, () => {
                loadNotes(notesList);
                showNotification('🗑️ Note deleted');
            });
        }
    });
}

// FIXED: Export notes function
function exportNotesAsTxt() {
    const pageId = getPageId();
    const storageKey = `notes_${pageId}`;
    
    let pageTitle;
    if (isYouTube) {
        pageTitle = document.querySelector('h1.ytd-watch-metadata, yt-formatted-string.style-scope.ytd-watch-metadata')?.textContent || document.title;
    } else {
        pageTitle = document.title || window.location.hostname;
    }
    
    chrome.storage.sync.get([storageKey], (result) => {
        const notes = result[storageKey] || [];
        
        if (notes.length === 0) {
            showNotification('📝 No notes to export!');
            return;
        }
        
        let txtContent = `FocusFlow Notes Export\n`;
        txtContent += `=====================\n\n`;
        txtContent += `${isYouTube ? 'Video' : 'Page'}: ${pageTitle}\n`;
        txtContent += `URL: ${window.location.href}\n`;
        txtContent += `Exported: ${new Date().toLocaleString()}\n`;
        txtContent += `Total Notes: ${notes.length}\n\n`;
        txtContent += `Notes:\n`;
        txtContent += '='.repeat(50) + '\n\n';
        
        notes.forEach((note, index) => {
            txtContent += `Note #${index + 1}\n`;
            txtContent += `Time: ${new Date(note.timestamp).toLocaleString()}\n`;
            txtContent += `Content:\n${note.content}\n\n`;
            txtContent += '-'.repeat(40) + '\n\n';
        });
        
        const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `FocusFlow_Notes_${pageTitle.substring(0, 30).replace(/[^a-z0-9]/gi, '_')}_${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showNotification('📄 Notes exported successfully!');
    });
}

// FIXED: Get page ID (works for all websites)
function getPageId() {
    if (isYouTube) {
        const urlParams = new URLSearchParams(window.location.search);
        return urlParams.get('v') || 'youtube_unknown';
    } else {
        // Create a unique ID based on the URL
        const url = window.location.href;
        // Simple hash function
        let hash = 0;
        for (let i = 0; i < url.length; i++) {
            const char = url.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return `page_${Math.abs(hash)}`;
    }
}

// FIXED: Show notification
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed !important;
        top: 20px !important;
        right: 20px !important;
        background: ${COLORS.primary} !important;
        color: white !important;
        padding: 12px 20px !important;
        border-radius: 8px !important;
        box-shadow: 0 10px 25px rgba(0,0,0,0.2) !important;
        z-index: 10001 !important;
        font-size: 14px !important;
        font-weight: 500 !important;
        font-family: 'Segoe UI', system-ui, sans-serif !important;
        animation: slideInRight 0.3s ease-out !important;
    `;
    
    // Add CSS animation
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideInRight {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
    `;
    document.head.appendChild(style);
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideInRight 0.3s ease-out reverse';
        setTimeout(() => {
            notification.remove();
            style.remove();
        }, 300);
    }, 3000);
}

// FIXED: Make element draggable
function makeDraggable(element) {
    let isDragging = false;
    let offsetX, offsetY;
    
    const header = element.querySelector('.notes-header, .timer-header');
    if (!header) return;
    
    header.style.cursor = 'grab';
    
    header.addEventListener('mousedown', startDrag);
    
    function startDrag(e) {
        if (e.target.tagName === 'BUTTON' && !e.target.classList.contains('resize-handle')) return;
        
        isDragging = true;
        offsetX = e.clientX - element.getBoundingClientRect().left;
        offsetY = e.clientY - element.getBoundingClientRect().top;
        
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', stopDrag);
        
        header.style.cursor = 'grabbing';
        element.style.userSelect = 'none';
    }
    
    function drag(e) {
        if (!isDragging) return;
        
        const x = e.clientX - offsetX;
        const y = e.clientY - offsetY;
        
        element.style.left = x + 'px';
        element.style.top = y + 'px';
        element.style.right = 'auto';
        element.style.bottom = 'auto';
    }
    
    function stopDrag() {
        isDragging = false;
        document.removeEventListener('mousemove', drag);
        document.removeEventListener('mouseup', stopDrag);
        
        header.style.cursor = 'grab';
        element.style.userSelect = '';
    }
}

// NEW: Make element resizable
function makeResizable(element, handle) {
    let startX, startY, startWidth, startHeight;
    
    handle.addEventListener('mousedown', initResize);
    
    function initResize(e) {
        startX = e.clientX;
        startY = e.clientY;
        startWidth = parseInt(document.defaultView.getComputedStyle(element).width, 10);
        startHeight = parseInt(document.defaultView.getComputedStyle(element).height, 10);
        
        document.addEventListener('mousemove', resize);
        document.addEventListener('mouseup', stopResize);
        
        e.preventDefault();
    }
    
    function resize(e) {
        element.style.width = (startWidth + e.clientX - startX) + 'px';
        element.style.height = (startHeight + e.clientY - startY) + 'px';
    }
    
    function stopResize() {
        document.removeEventListener('mousemove', resize);
        document.removeEventListener('mouseup', stopResize);
    }
}

// ============================================
// AI STUDY ASSISTANT SIDEBAR
// ============================================

// aiSidebar already declared at top of file (line 28)
let aiConversationHistory = [];

function openAiSidebar() {
    // If sidebar already exists, just show it
    if (aiSidebar) {
        aiSidebar.style.display = 'flex';
        // Move notes button to left side when AI opens
        if (notesButton) {
            notesButton.style.left = '20px';
            notesButton.style.right = 'auto';
        }
        return;
    }
    
    // Create sidebar
    aiSidebar = document.createElement('div');
    aiSidebar.className = 'focusflow-ai-sidebar';
    aiSidebar.style.cssText = `
        position: fixed !important;
        top: 0 !important;
        right: 0 !important;
        width: 400px !important;
        height: 100vh !important;
        background: ${COLORS.background} !important;
        box-shadow: -4px 0 20px rgba(0,0,0,0.15) !important;
        z-index: 999999 !important;
        display: flex !important;
        flex-direction: column !important;
        font-family: 'Segoe UI', system-ui, sans-serif !important;
        border-left: 1px solid ${COLORS.border} !important;
        transition: transform 0.3s ease !important;
    `;
    
    aiSidebar.innerHTML = `
        <div class="ai-header" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <div>
                <h2 style="margin: 0; font-size: 18px; font-weight: 700;">🧠 AI Study Assistant</h2>
                <p style="margin: 5px 0 0 0; font-size: 12px; opacity: 0.9;">Powered by Gemini 2.0 Flash</p>
            </div>
            <button class="ai-close-btn" style="background: rgba(255,255,255,0.2); border: none; color: white; border-radius: 8px; width: 36px; height: 36px; cursor: pointer; font-size: 20px; display: flex; align-items: center; justify-content: center; transition: all 0.2s;">×</button>
        </div>
        
        <div class="ai-setup" style="padding: 20px; background: #fff3cd; border-bottom: 1px solid #ffc107; display: none;">
            <p style="margin: 0 0 10px 0; font-size: 13px; color: #856404; font-weight: 600;">⚠️ API Key Required</p>
            <p style="margin: 0 0 10px 0; font-size: 12px; color: #856404;">Get your free API key from <a href="https://aistudio.google.com/app/apikey" target="_blank" style="color: #667eea; font-weight: 600;">Google AI Studio</a></p>
            <input type="password" class="ai-api-key-input" placeholder="Enter your Gemini API key" style="width: 100%; padding: 10px; border: 1px solid #ffc107; border-radius: 6px; font-size: 13px; margin-bottom: 10px;">
            <button class="ai-save-key-btn" style="width: 100%; padding: 10px; background: #667eea; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 13px;">Save API Key</button>
        </div>
        
        <div class="ai-chat-container" style="flex: 1; overflow-y: auto; padding: 20px; background: #f8f9fa; display: flex; flex-direction: column; gap: 15px;">
            <div class="ai-welcome" style="text-align: center; padding: 40px 20px; color: ${COLORS.secondary};">
                <div style="font-size: 48px; margin-bottom: 15px;">🤖</div>
                <h3 style="margin: 0 0 10px 0; font-size: 16px; color: ${COLORS.text};">Welcome to AI Study Assistant!</h3>
                <p style="margin: 0; font-size: 13px; line-height: 1.6;">Ask me anything about your studies:<br>
                • Explain complex topics<br>
                • Summarize articles<br>
                • Generate flashcards<br>
                • Practice questions<br>
                • Study tips & more!</p>
            </div>
        </div>
        
        <div class="ai-input-container" style="padding: 15px; background: white; border-top: 1px solid ${COLORS.border}; display: flex; flex-direction: column; gap: 10px;">
            <div style="display: flex; gap: 10px;">
                <button class="ai-quick-btn" data-prompt="Summarize this page" style="flex: 1; padding: 8px; background: #e3f2fd; color: #1976d2; border: none; border-radius: 6px; cursor: pointer; font-size: 11px; font-weight: 600;">📄 Summarize</button>
                <button class="ai-quick-btn" data-prompt="Create flashcards from this content" style="flex: 1; padding: 8px; background: #f3e5f5; color: #7b1fa2; border: none; border-radius: 6px; cursor: pointer; font-size: 11px; font-weight: 600;">🃏 Flashcards</button>
                <button class="ai-quick-btn" data-prompt="Explain this topic simply" style="flex: 1; padding: 8px; background: #e8f5e9; color: #388e3c; border: none; border-radius: 6px; cursor: pointer; font-size: 11px; font-weight: 600;">💡 Explain</button>
            </div>
            <div style="display: flex; gap: 10px;">
                <textarea class="ai-input" placeholder="Ask me anything..." style="flex: 1; padding: 12px; border: 1px solid ${COLORS.border}; border-radius: 8px; font-size: 14px; font-family: inherit; resize: none; height: 60px;"></textarea>
                <button class="ai-send-btn" style="width: 60px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 20px; display: flex; align-items: center; justify-content: center; transition: all 0.2s;">➤</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(aiSidebar);
    
    // Move notes button to left side when AI opens
    if (notesButton) {
        notesButton.style.left = '20px';
        notesButton.style.right = 'auto';
    }
    
    // Get elements
    const closeBtn = aiSidebar.querySelector('.ai-close-btn');
    const setupDiv = aiSidebar.querySelector('.ai-setup');
    const apiKeyInput = aiSidebar.querySelector('.ai-api-key-input');
    const saveKeyBtn = aiSidebar.querySelector('.ai-save-key-btn');
    const chatContainer = aiSidebar.querySelector('.ai-chat-container');
    const aiInput = aiSidebar.querySelector('.ai-input');
    const sendBtn = aiSidebar.querySelector('.ai-send-btn');
    const quickBtns = aiSidebar.querySelectorAll('.ai-quick-btn');
    
    // Check if API key exists
    chrome.storage.sync.get(['geminiApiKey'], (result) => {
        if (!result.geminiApiKey) {
            setupDiv.style.display = 'block';
        }
    });
    
    // Close button
    closeBtn.addEventListener('click', () => {
        aiSidebar.style.display = 'none';
        // Move notes button back to right side when AI closes
        if (notesButton) {
            notesButton.style.right = '20px';
            notesButton.style.left = 'auto';
        }
    });
    
    // Save API key
    saveKeyBtn.addEventListener('click', () => {
        const apiKey = apiKeyInput.value.trim();
        if (apiKey) {
            chrome.storage.sync.set({ geminiApiKey: apiKey }, () => {
                setupDiv.style.display = 'none';
                showNotification('✅ API Key saved!');
            });
        } else {
            showNotification('⚠️ Please enter a valid API key');
        }
    });
    
    // Send message
    async function sendMessage(message) {
        if (!message.trim()) return;
        
        // Check API key
        chrome.storage.sync.get(['geminiApiKey'], async (result) => {
            if (!result.geminiApiKey) {
                setupDiv.style.display = 'block';
                showNotification('⚠️ Please set your API key first');
                return;
            }
            
            // Add user message to chat
            addMessageToChat('user', message);
            aiInput.value = '';
            
            // Show loading
            const loadingId = addMessageToChat('assistant', '🤔 Thinking...');
            
            try {
                // Get page context
                const pageContext = `Page Title: ${document.title}\nURL: ${window.location.href}\n\nPage Content (first 2000 chars):\n${document.body.innerText.substring(0, 2000)}`;
                
                // Call Gemini API
                const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${result.geminiApiKey}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        contents: [{
                            parts: [{
                                text: `You are a helpful AI study assistant. The user is currently on this page:\n\n${pageContext}\n\nUser question: ${message}\n\nProvide a helpful, concise answer focused on studying and learning.`
                            }]
                        }]
                    })
                });
                
                const data = await response.json();
                
                // Remove loading message
                document.getElementById(loadingId)?.remove();
                
                if (data.candidates && data.candidates[0]?.content?.parts[0]?.text) {
                    const aiResponse = data.candidates[0].content.parts[0].text;
                    addMessageToChat('assistant', aiResponse);
                    
                    // Save conversation
                    aiConversationHistory.push({ user: message, assistant: aiResponse });
                } else {
                    addMessageToChat('assistant', '❌ Sorry, I couldn\'t generate a response. Please try again.');
                }
            } catch (error) {
                console.error('AI Error:', error);
                document.getElementById(loadingId)?.remove();
                addMessageToChat('assistant', '❌ Error: ' + error.message + '\n\nPlease check your API key and try again.');
            }
        });
    }
    
    // Add message to chat
    function addMessageToChat(role, message) {
        const messageId = 'msg-' + Date.now();
        const messageDiv = document.createElement('div');
        messageDiv.id = messageId;
        messageDiv.style.cssText = `
            padding: 12px 16px;
            border-radius: 12px;
            font-size: 14px;
            line-height: 1.6;
            max-width: 85%;
            word-wrap: break-word;
            ${role === 'user' 
                ? `background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; margin-left: auto; text-align: right;` 
                : `background: white; color: ${COLORS.text}; border: 1px solid ${COLORS.border};`}
        `;
        
        // Remove welcome message if exists
        const welcome = chatContainer.querySelector('.ai-welcome');
        if (welcome) welcome.remove();
        
        messageDiv.textContent = message;
        chatContainer.appendChild(messageDiv);
        chatContainer.scrollTop = chatContainer.scrollHeight;
        
        return messageId;
    }
    
    // Send button click
    sendBtn.addEventListener('click', () => {
        sendMessage(aiInput.value);
    });
    
    // Enter key to send
    aiInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage(aiInput.value);
        }
    });
    
    // Quick action buttons
    quickBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const prompt = btn.getAttribute('data-prompt');
            aiInput.value = prompt;
            sendMessage(prompt);
        });
    });
}

// Initialize
initialize();

// Listen for page changes
let lastUrl = location.href;
new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
        lastUrl = url;
        if (url.includes('/watch')) {
            console.log("🔄 YouTube page changed to watch page");
            setTimeout(() => {
                createNotesButton();
                chrome.storage.sync.get(['youtubeFocusEnabled'], (settings) => {
                    if (settings.youtubeFocusEnabled) {
                        setTimeout(() => applyYouTubeFocus(true), 1000);
                    }
                });
            }, 1000);
        }
    }
}).observe(document, {subtree: true, childList: true});

// DUPLICATE MESSAGE LISTENER REMOVED - Using consolidated listener at top of file