document.addEventListener('DOMContentLoaded', function() {
  console.log("FocusFlow v1.3.0 popup loaded - START THE UP");
  
  // Get all elements
  const blockingToggle = document.getElementById('blockingToggle');
  const youtubeToggle = document.getElementById('youtubeToggle');
  const timerDuration = document.getElementById('timerDuration');
  const startTimerBtn = document.getElementById('startTimerBtn');
  const customBlockInput = document.getElementById('customBlockInput');
  const addBlockBtn = document.getElementById('addBlockBtn');
  const blockListDisplay = document.getElementById('blockListDisplay');
  const statusMessage = document.getElementById('statusMessage');
  
  // NEW: Universal tools
  const universalNotesToggle = document.getElementById('universalNotesToggle');
  const universalTimerToggle = document.getElementById('universalTimerToggle');
  
  // NEW: Theme selector
  const themeSelect = document.getElementById('themeSelect');
  
  // NEW: Break reminders
  const breakRemindersToggle = document.getElementById('breakRemindersToggle');
  
  // OLD MUSIC PLAYER ELEMENTS REMOVED - Using Quick Music Player instead
  
  // NEW v1.3.0: Study Mode elements
  const studyModeOverlay = document.getElementById('studyModeOverlay');
  const startStudyBtn = document.getElementById('startStudyBtn');
  const studyActiveBadge = document.getElementById('studyActiveBadge');
  const studyTimerDisplay = document.getElementById('studyTimerDisplay');
  const mainContainer = document.getElementById('mainContainer');
  
  // NEW v1.3.0: Quick Music elements
  const quickMusicBtn = document.getElementById('quickMusicBtn');
  const musicControlsExpanded = document.getElementById('musicControlsExpanded');
  const musicSelectQuick = document.getElementById('musicSelectQuick');
  const playMusicBtnQuick = document.getElementById('playMusicBtnQuick');
  const pauseMusicBtnQuick = document.getElementById('pauseMusicBtnQuick');
  const stopMusicBtnQuick = document.getElementById('stopMusicBtnQuick');
  const volumeSliderQuick = document.getElementById('volumeSliderQuick');
  const volumeValueQuick = document.getElementById('volumeValueQuick');
  
  // NEW v1.3.0: YouTube comments toggle
  const hideCommentsToggle = document.getElementById('hideCommentsToggle');

  // Status message function - Modern design
  function showStatus(message, type = 'success') {
    statusMessage.textContent = message;
    statusMessage.className = 'status-message visible ' + type;
    
    setTimeout(() => {
      statusMessage.classList.remove('visible');
    }, 3000);
  }

  // Load settings when popup opens
  loadSettings();
  
  // NEW v1.3.0: Check Study Mode status
  checkStudyMode();

  function loadSettings() {
    chrome.runtime.sendMessage({action: "getSettings"}, (response) => {
      console.log("Loaded settings:", response);
      
      if (response) {
        blockingToggle.checked = response.blockingEnabled || false;
        youtubeToggle.checked = response.youtubeFocusEnabled || false;
        
        // FIX: Load saved timer duration (not default 25)
        const savedDuration = response.timerDuration || 25;
        timerDuration.value = savedDuration;
        console.log(`Timer duration loaded: ${savedDuration} minutes`);
        
        // NEW: Universal tools
        universalNotesToggle.checked = response.universalNotesEnabled || false;
        universalTimerToggle.checked = response.universalTimerEnabled || false;
        
        // NEW: Theme
        themeSelect.value = response.theme || 'dark';
        applyTheme(response.theme || 'dark');
        
        // NEW: Break reminders
        breakRemindersToggle.checked = response.breakRemindersEnabled || false;
        
        // NEW v1.3.0: YouTube comments
        hideCommentsToggle.checked = response.hideYouTubeComments !== false; // Default true
        
        renderBlockList(response.blockList || []);
        
        showStatus('✅ Settings loaded successfully!', 'success');
      } else {
        showStatus('❌ Error loading settings!', 'error');
      }
    });
  }
  
  // NEW v1.3.0: Study Mode Functions
  function checkStudyMode() {
    chrome.storage.sync.get(['studySessionActive', 'studySessionEnd'], (result) => {
      if (result.studySessionActive && result.studySessionEnd) {
        const now = Date.now();
        if (now < result.studySessionEnd) {
          // Study session is active
          showStudyActive(result.studySessionEnd);
        } else {
          // Study session expired
          endStudySession();
        }
      } else {
        // No active study session
        showStudyModeOverlay();
      }
    });
  }
  
  function showStudyModeOverlay() {
    studyModeOverlay.classList.remove('hidden');
    mainContainer.style.display = 'none';
  }
  
  function hideStudyModeOverlay() {
    studyModeOverlay.classList.add('hidden');
    mainContainer.style.display = 'block';
  }
  
  function showStudyActive(endTime) {
    hideStudyModeOverlay();
    studyActiveBadge.style.display = 'flex';
    updateStudyTimer(endTime);
  }
  
  function updateStudyTimer(endTime) {
    const updateInterval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, endTime - now);
      
      if (remaining === 0) {
        clearInterval(updateInterval);
        endStudySession();
        return;
      }
      
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      studyTimerDisplay.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }, 1000);
  }
  
  function endStudySession() {
    chrome.storage.sync.set({
      studySessionActive: false,
      studySessionEnd: null
    }, () => {
      studyActiveBadge.style.display = 'none';
      showStudyModeOverlay();
      showStatus('🎉 Study session completed!', 'success');
    });
  }
  
  // Start Study Button
  startStudyBtn.addEventListener('click', () => {
    const duration = 25 * 60 * 1000; // 25 minutes default
    const endTime = Date.now() + duration;
    
    chrome.storage.sync.set({
      studySessionActive: true,
      studySessionEnd: endTime
    }, () => {
      showStudyActive(endTime);
      showStatus('🚀 Study session started!', 'success');
    });
  });
  
  // Study Active Badge Click (to end session early)
  studyActiveBadge.addEventListener('click', () => {
    if (confirm('End study session early?')) {
      endStudySession();
    }
  });

  // Website blocking toggle
  blockingToggle.addEventListener('change', function() {
    const settings = { blockingEnabled: this.checked };
    
    chrome.runtime.sendMessage({
      action: "saveSettings",
      settings: settings
    }, (response) => {
      if (response && response.success) {
        showStatus(`🛡️ Website blocking ${this.checked ? 'enabled' : 'disabled'}`, 'success');
      } else {
        showStatus('❌ Error saving settings!', 'error');
      }
    });
  });

  // YouTube focus mode
  youtubeToggle.addEventListener('change', function() {
    const settings = { youtubeFocusEnabled: this.checked };
    
    chrome.runtime.sendMessage({
      action: "saveSettings", 
      settings: settings
    }, (response) => {
      if (response && response.success) {
        showStatus(`📺 YouTube focus ${this.checked ? 'enabled' : 'disabled'}`, 'success');
        
        // Apply to current YouTube tab
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
          if (tabs[0] && tabs[0].url.includes('youtube.com')) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: "toggleYouTubeFocus",
              enabled: this.checked
            }).catch(err => console.log("YouTube tab not ready:", err));
          }
        });
      } else {
        showStatus('❌ Error saving settings!', 'error');
      }
    });
  });
  
  // NEW v1.3.0: YouTube Comments Toggle
  hideCommentsToggle.addEventListener('change', function() {
    const settings = { hideYouTubeComments: this.checked };
    
    chrome.runtime.sendMessage({
      action: "saveSettings",
      settings: settings
    }, (response) => {
      if (response && response.success) {
        showStatus(`💬 YouTube comments ${this.checked ? 'hidden' : 'visible'}`, 'success');
        
        // Apply to current YouTube tab
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
          if (tabs[0] && tabs[0].url.includes('youtube.com')) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: "toggleYouTubeComments",
              hide: this.checked
            }).catch(err => console.log("YouTube tab not ready:", err));
          }
        });
      } else {
        showStatus('❌ Error saving settings!', 'error');
      }
    });
  });
  
  // NEW v1.3.0: Quick Music Button
  quickMusicBtn.addEventListener('click', () => {
    musicControlsExpanded.classList.toggle('active');
  });
  
  // Quick Music Controls
  playMusicBtnQuick.addEventListener('click', () => {
    const musicType = musicSelectQuick.value;
    if (musicType) {
      chrome.runtime.sendMessage({
        action: "playMusic",
        musicType: musicType,
        volume: volumeSliderQuick.value / 100
      }, (response) => {
        if (response && response.success) {
          playMusicBtnQuick.style.display = 'none';
          pauseMusicBtnQuick.style.display = 'block';
          showStatus(`🎵 Playing music`, 'success');
        }
      });
    } else {
      showStatus('⚠️ Select music first', 'error');
    }
  });
  
  pauseMusicBtnQuick.addEventListener('click', () => {
    chrome.runtime.sendMessage({action: "pauseMusic"}, (response) => {
      if (response && response.success) {
        pauseMusicBtnQuick.style.display = 'none';
        playMusicBtnQuick.style.display = 'block';
        showStatus('⏸️ Music paused', 'info');
      }
    });
  });
  
  stopMusicBtnQuick.addEventListener('click', () => {
    chrome.runtime.sendMessage({action: "stopMusic"}, (response) => {
      if (response && response.success) {
        pauseMusicBtnQuick.style.display = 'none';
        playMusicBtnQuick.style.display = 'block';
        musicSelectQuick.value = '';
        showStatus('⏹️ Music stopped', 'success');
      }
    });
  });
  
  volumeSliderQuick.addEventListener('input', function() {
    const volume = this.value;
    volumeValueQuick.textContent = volume + '%';
    chrome.runtime.sendMessage({
      action: "setVolume",
      volume: volume / 100
    });
  });

  // NEW: Universal Notes Toggle
  universalNotesToggle.addEventListener('change', function() {
    const settings = { universalNotesEnabled: this.checked };
    
    chrome.runtime.sendMessage({
      action: "saveSettings",
      settings: settings
    }, (response) => {
      if (response && response.success) {
        showStatus(`📝 Universal notes ${this.checked ? 'enabled' : 'disabled'}`, 'success');
        
        // Apply to current tab
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
          if (tabs[0]) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: "toggleUniversalNotes", 
              enabled: this.checked
            }).catch(err => console.log("Tab not ready:", err));
          }
        });
      } else {
        showStatus('❌ Error saving settings!', 'error');
      }
    });
  });

  // NEW: Universal Timer Toggle
  universalTimerToggle.addEventListener('change', function() {
    const settings = { universalTimerEnabled: this.checked };
    
    chrome.runtime.sendMessage({
      action: "saveSettings",
      settings: settings
    }, (response) => {
      if (response && response.success) {
        showStatus(`⏱️ Universal timer ${this.checked ? 'enabled' : 'disabled'}`, 'success');
        
        // Apply to current tab
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
          if (tabs[0]) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: "toggleUniversalTimer", 
              enabled: this.checked
            }).catch(err => console.log("Tab not ready:", err));
          }
        });
      } else {
        showStatus('❌ Error saving settings!', 'error');
      }
    });
  });

  // NEW: Consolidated Start Timer Button
  startTimerBtn.addEventListener('click', function() {
    const duration = parseInt(timerDuration.value);
    if (duration >= 1 && duration <= 120) {
      const settings = { timerDuration: duration };
      
      chrome.runtime.sendMessage({
        action: "saveSettings",
        settings: settings
      }, (response) => {
        if (response && response.success) {
          // Start timer on current tab
          chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            if (tabs[0]) {
              chrome.tabs.sendMessage(tabs[0].id, {
                action: "startTimer",
                duration: duration
              }).catch(err => {
                console.log("Tab not ready:", err);
                showStatus('⚠️ Open a webpage to use timer!', 'error');
              });
            }
          });
          showStatus(`⏱️ Timer started for ${duration} minutes!`, 'success');
        } else {
          showStatus('❌ Error saving settings!', 'error');
        }
      });
    } else {
      showStatus('⚠️ Enter 1-120 minutes', 'error');
    }
  });

  // NEW: Theme Selector
  themeSelect.addEventListener('change', function() {
    const theme = this.value;
    const settings = { theme: theme };
    
    chrome.runtime.sendMessage({
      action: "saveSettings",
      settings: settings
    }, (response) => {
      if (response && response.success) {
        applyTheme(theme);
        showStatus(`🎨 Theme changed to ${theme}`, 'success');
      } else {
        showStatus('❌ Error saving settings!', 'error');
      }
    });
  });

  // NEW: Break Reminders Toggle
  breakRemindersToggle.addEventListener('change', function() {
    const settings = { breakRemindersEnabled: this.checked };
    
    chrome.runtime.sendMessage({
      action: "saveSettings",
      settings: settings
    }, (response) => {
      if (response && response.success) {
        showStatus(`🔔 Break reminders ${this.checked ? 'enabled' : 'disabled'}`, 'success');
        
        if (this.checked) {
          // Start break reminder system
          chrome.runtime.sendMessage({action: "startBreakReminders"});
        } else {
          chrome.runtime.sendMessage({action: "stopBreakReminders"});
        }
      } else {
        showStatus('❌ Error saving settings!', 'error');
      }
    });
  });

  // NEW: AI Study Assistant Button
  const openAiSidebarBtn = document.getElementById('openAiSidebarBtn');
  openAiSidebarBtn.addEventListener('click', function() {
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: "openAiSidebar"
        }).catch(err => {
          console.log("Tab not ready:", err);
          showStatus('⚠️ Open a webpage to use AI Assistant!', 'error');
        });
        showStatus('🧠 Opening AI Assistant...', 'success');
      }
    });
  });

  // Add custom block site - FIXED VERSION
  addBlockBtn.addEventListener('click', function() {
    const site = customBlockInput.value.trim().toLowerCase();
    if (site) {
      // Clean the site input - FIXED CLEANING
      const cleanSite = site.replace(/https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      
      // Validate site format
      if (!cleanSite || !cleanSite.includes('.')) {
        showStatus('⚠️ Enter a valid website domain (example.com)', 'error');
        return;
      }
      
      chrome.runtime.sendMessage({action: "getSettings"}, (response) => {
        if (!response) {
          showStatus('❌ Error loading settings!', 'error');
          return;
        }
        
        const currentBlockList = response.blockList || [];
        
        if (!currentBlockList.includes(cleanSite)) {
          const updatedBlockList = [...currentBlockList, cleanSite];
          const settings = { blockList: updatedBlockList };
          
          chrome.runtime.sendMessage({
            action: "saveSettings",
            settings: settings
          }, (response) => {
            if (response && response.success) {
              showStatus(`🚫 "${cleanSite}" blocked`, 'success');
              customBlockInput.value = '';
              renderBlockList(updatedBlockList);
            } else {
              showStatus('❌ Error saving settings!', 'error');
            }
          });
        } else {
          showStatus(`⚠️ "${cleanSite}" already blocked`, 'error');
        }
      });
    } else {
      showStatus('⚠️ Enter website domain', 'error');
    }
  });

  // Render block list
  function renderBlockList(blockList) {
    blockListDisplay.innerHTML = '';
    
    if (blockList.length === 0) {
      blockListDisplay.innerHTML = '<div style="padding: 10px; text-align: center; color: #666; font-style: italic;">No custom sites blocked</div>';
      return;
    }
    
    const ul = document.createElement('ul');
    ul.style.listStyle = 'none';
    ul.style.padding = '0';
    ul.style.margin = '0';
    
    blockList.forEach((site) => {
      const li = document.createElement('li');
      li.style.display = 'flex';
      li.style.justifyContent = 'space-between';
      li.style.alignItems = 'center';
      li.style.padding = '8px 0';
      li.style.borderBottom = '1px solid #e0e0e0';
      
      li.innerHTML = `
        <span style="font-size: 13px; color: #333;">${site}</span>
        <button class="remove-btn" data-site="${site}" style="background: #ff6b6b; color: white; border: none; border-radius: 4px; padding: 4px 8px; font-size: 11px; cursor: pointer;">Remove</button>
      `;
      ul.appendChild(li);
    });
    
    blockListDisplay.appendChild(ul);
    
    // Add remove event listeners
    blockListDisplay.querySelectorAll('.remove-btn').forEach(btn => {
      btn.addEventListener('click', function() {
        const siteToRemove = this.getAttribute('data-site');
        removeBlockSite(siteToRemove);
      });
    });
  }

  // Remove block site
  function removeBlockSite(site) {
    chrome.runtime.sendMessage({action: "getSettings"}, (response) => {
      if (!response) {
        showStatus('❌ Error loading settings!', 'error');
        return;
      }
      
      const currentBlockList = response.blockList || [];
      const updatedBlockList = currentBlockList.filter(s => s !== site);
      
      const settings = { blockList: updatedBlockList };
      
      chrome.runtime.sendMessage({
        action: "saveSettings",
        settings: settings
      }, (response) => {
        if (response && response.success) {
          showStatus(`✅ "${site}" unblocked`, 'success');
          renderBlockList(updatedBlockList);
        } else {
          showStatus('❌ Error saving settings!', 'error');
        }
      });
    });
  }

  // Add Enter key support for block input
  customBlockInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
      addBlockBtn.click();
    }
  });

  // Add input validation for timer duration
  timerDuration.addEventListener('input', function() {
    const value = parseInt(this.value);
    if (value < 1) this.value = 1;
    if (value > 120) this.value = 120;
  });

  // OLD MUSIC PLAYER REMOVED - Using Quick Music Player at top instead

  // NEW: Apply Theme Function
  function applyTheme(theme) {
    const root = document.documentElement;
    
    // Theme color palettes
    const themes = {
      dark: {
        '--bg-main': '#0f172a',
        '--bg-card': '#1e293b',
        '--bg-hover': '#334155',
        '--text-primary': '#f1f5f9',
        '--text-secondary': '#94a3b8',
        '--primary': '#6366f1',
        '--gradient-primary': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      },
      light: {
        '--bg-main': '#ffffff',
        '--bg-card': '#f8fafc',
        '--bg-hover': '#e2e8f0',
        '--text-primary': '#1e293b',
        '--text-secondary': '#64748b',
        '--primary': '#6366f1',
        '--gradient-primary': 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      },
      cyberpunk: {
        '--bg-main': '#0a0e27',
        '--bg-card': '#1a1f3a',
        '--bg-hover': '#2a2f4a',
        '--text-primary': '#00ff9f',
        '--text-secondary': '#ff006e',
        '--primary': '#00ff9f',
        '--gradient-primary': 'linear-gradient(135deg, #00ff9f 0%, #00b8ff 100%)'
      },
      pastel: {
        '--bg-main': '#fef3f3',
        '--bg-card': '#fff0f6',
        '--bg-hover': '#ffe4f1',
        '--text-primary': '#5a3a5a',
        '--text-secondary': '#8a6a8a',
        '--primary': '#ff9ed8',
        '--gradient-primary': 'linear-gradient(135deg, #ffc3f0 0%, #c3b1ff 100%)'
      },
      ocean: {
        '--bg-main': '#0a1929',
        '--bg-card': '#132f4c',
        '--bg-hover': '#1e4976',
        '--text-primary': '#b2ebf2',
        '--text-secondary': '#4dd0e1',
        '--primary': '#00bcd4',
        '--gradient-primary': 'linear-gradient(135deg, #00bcd4 0%, #0097a7 100%)'
      },
      forest: {
        '--bg-main': '#1a2f1a',
        '--bg-card': '#2d4a2d',
        '--bg-hover': '#3d5a3d',
        '--text-primary': '#c8e6c9',
        '--text-secondary': '#81c784',
        '--primary': '#4caf50',
        '--gradient-primary': 'linear-gradient(135deg, #66bb6a 0%, #388e3c 100%)'
      },
      sunset: {
        '--bg-main': '#2d1b2e',
        '--bg-card': '#4a2f4b',
        '--bg-hover': '#5a3f5b',
        '--text-primary': '#ffe0b2',
        '--text-secondary': '#ffb74d',
        '--primary': '#ff6f00',
        '--gradient-primary': 'linear-gradient(135deg, #ff6f00 0%, #d84315 100%)'
      },
      midnight: {
        '--bg-main': '#0d1117',
        '--bg-card': '#161b22',
        '--bg-hover': '#21262d',
        '--text-primary': '#c9d1d9',
        '--text-secondary': '#8b949e',
        '--primary': '#58a6ff',
        '--gradient-primary': 'linear-gradient(135deg, #58a6ff 0%, #1f6feb 100%)'
      },
      rosegold: {
        '--bg-main': '#2d1f1f',
        '--bg-card': '#3d2f2f',
        '--bg-hover': '#4d3f3f',
        '--text-primary': '#ffd7d7',
        '--text-secondary': '#e8b4b4',
        '--primary': '#e8a4a4',
        '--gradient-primary': 'linear-gradient(135deg, #e8a4a4 0%, #d88888 100%)'
      },
      mint: {
        '--bg-main': '#1a2f2a',
        '--bg-card': '#2a3f3a',
        '--bg-hover': '#3a4f4a',
        '--text-primary': '#d7ffd7',
        '--text-secondary': '#b4e8b4',
        '--primary': '#7dd87d',
        '--gradient-primary': 'linear-gradient(135deg, #7dd87d 0%, #5dc85d 100%)'
      },
      lavender: {
        '--bg-main': '#1f1a2f',
        '--bg-card': '#2f2a3f',
        '--bg-hover': '#3f3a4f',
        '--text-primary': '#e8d7ff',
        '--text-secondary': '#c8b4e8',
        '--primary': '#a87de8',
        '--gradient-primary': 'linear-gradient(135deg, #a87de8 0%, #885dc8 100%)'
      },
      mocha: {
        '--bg-main': '#2a1f1a',
        '--bg-card': '#3a2f2a',
        '--bg-hover': '#4a3f3a',
        '--text-primary': '#ffe8d7',
        '--text-secondary': '#d8c8b4',
        '--primary': '#c89d7d',
        '--gradient-primary': 'linear-gradient(135deg, #c89d7d 0%, #a87d5d 100%)'
      }
    };
    
    const selectedTheme = themes[theme] || themes.dark;
    
    // Apply theme colors
    Object.keys(selectedTheme).forEach(key => {
      root.style.setProperty(key, selectedTheme[key]);
    });
    
    console.log(`Theme applied: ${theme}`);
  }

  // Initialize with a slight delay to ensure DOM is ready
  setTimeout(() => {
    console.log("Popup fully initialized");
  }, 100);
});