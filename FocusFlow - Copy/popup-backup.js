document.addEventListener('DOMContentLoaded', function() {
  console.log("FocusFlow popup loaded");
  
  // Get all elements
  const blockingToggle = document.getElementById('blockingToggle');
  const youtubeToggle = document.getElementById('youtubeToggle');
  const floatingTimerToggle = document.getElementById('floatingTimerToggle');
  const timerDuration = document.getElementById('timerDuration');
  const setTimerBtn = document.getElementById('setTimerBtn');
  const customBlockInput = document.getElementById('customBlockInput');
  const addBlockBtn = document.getElementById('addBlockBtn');
  const blockListDisplay = document.getElementById('blockListDisplay');
  const quickTimerBtn = document.getElementById('quickTimerBtn');
  const quickNotesBtn = document.getElementById('quickNotesBtn');
  const quickMusicBtn = document.getElementById('quickMusicBtn');
  const statusMessage = document.getElementById('statusMessage');
  
  // Music player elements
  const musicSelect = document.getElementById('musicSelect');
  const playMusicBtn = document.getElementById('playMusicBtn');
  const pauseMusicBtn = document.getElementById('pauseMusicBtn');
  const stopMusicBtn = document.getElementById('stopMusicBtn');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeValue = document.getElementById('volumeValue');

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

  function loadSettings() {
    chrome.runtime.sendMessage({action: "getSettings"}, (response) => {
      console.log("Loaded settings:", response);
      
      if (response) {
        blockingToggle.checked = response.blockingEnabled || false;
        youtubeToggle.checked = response.youtubeFocusEnabled || false;
        floatingTimerToggle.checked = response.showFloatingTimer || false;
        timerDuration.value = response.timerDuration || 25;
        
        renderBlockList(response.blockList || []);
        
        showStatus('✅ Settings loaded successfully!', 'success');
      } else {
        showStatus('❌ Error loading settings!', 'error');
      }
    });
  }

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

  // Floating timer toggle
  floatingTimerToggle.addEventListener('change', function() {
    const settings = { showFloatingTimer: this.checked };
    
    chrome.runtime.sendMessage({
      action: "saveSettings",
      settings: settings
    }, (response) => {
      if (response && response.success) {
        showStatus(`⏱️ Floating timer ${this.checked ? 'enabled' : 'disabled'}`, 'success');
        
        // Apply to current tab
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
          if (tabs[0]) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: "toggleFloatingTimer", 
              enabled: this.checked
            }).catch(err => console.log("Tab not ready:", err));
          }
        });
      } else {
        showStatus('❌ Error saving settings!', 'error');
      }
    });
  });

  // Set timer duration
  setTimerBtn.addEventListener('click', function() {
    const duration = parseInt(timerDuration.value);
    if (duration >= 1 && duration <= 120) {
      const settings = { timerDuration: duration };
      
      chrome.runtime.sendMessage({
        action: "saveSettings",
        settings: settings
      }, (response) => {
        if (response && response.success) {
          showStatus(`⏰ Timer set to ${duration} minutes`, 'success');
        } else {
          showStatus('❌ Error saving settings!', 'error');
        }
      });
    } else {
      showStatus('⚠️ Enter 1-120 minutes', 'error');
    }
  });

  // Quick timer button
  quickTimerBtn.addEventListener('click', function() {
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: "showFloatingTimer"
        }).catch(err => {
          console.log("Tab not ready:", err);
          showStatus('⚠️ Open a webpage to use timer!', 'error');
        });
        showStatus("⏱️ Timer activated!", 'success');
      }
    });
  });

  // Quick notes button
  quickNotesBtn.addEventListener('click', function() {
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: "showNotesPopup"
        }).catch(err => {
          console.log("Tab not ready:", err);
          showStatus('⚠️ Open YouTube to use notes!', 'error');
        });
        showStatus("📝 Opening notes...", 'info');
      }
    });
  });

  // Quick music button
  quickMusicBtn.addEventListener('click', function() {
    // Scroll to music section
    const musicSection = document.querySelector('.music-controls').closest('.setting-group');
    musicSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    
    // Highlight the music section briefly
    musicSection.style.transition = 'all 0.3s ease';
    musicSection.style.transform = 'scale(1.02)';
    musicSection.style.boxShadow = '0 8px 24px rgba(37, 99, 235, 0.3)';
    
    setTimeout(() => {
      musicSection.style.transform = 'scale(1)';
      musicSection.style.boxShadow = '';
    }, 500);
    
    showStatus("🎵 Select music below", 'info');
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

  // Music player functionality
  musicSelect.addEventListener('change', function() {
    if (this.value) {
      playMusicBtn.disabled = false;
      stopMusicBtn.disabled = false;
    } else {
      playMusicBtn.disabled = true;
      pauseMusicBtn.disabled = true;
      stopMusicBtn.disabled = true;
    }
  });

  playMusicBtn.addEventListener('click', function() {
    const musicType = musicSelect.value;
    if (musicType) {
      chrome.runtime.sendMessage({
        action: "playMusic",
        musicType: musicType,
        volume: volumeSlider.value / 100
      }, (response) => {
        if (response && response.success) {
          playMusicBtn.style.display = 'none';
          pauseMusicBtn.style.display = 'flex';
          pauseMusicBtn.disabled = false;
          showStatus(`🎵 Playing ${musicSelect.options[musicSelect.selectedIndex].text}`, 'success');
        }
      });
    }
  });

  pauseMusicBtn.addEventListener('click', function() {
    chrome.runtime.sendMessage({action: "pauseMusic"}, (response) => {
      if (response && response.success) {
        pauseMusicBtn.style.display = 'none';
        playMusicBtn.style.display = 'flex';
        showStatus('⏸️ Music paused', 'info');
      }
    });
  });

  stopMusicBtn.addEventListener('click', function() {
    chrome.runtime.sendMessage({action: "stopMusic"}, (response) => {
      if (response && response.success) {
        pauseMusicBtn.style.display = 'none';
        playMusicBtn.style.display = 'flex';
        musicSelect.value = '';
        playMusicBtn.disabled = true;
        pauseMusicBtn.disabled = true;
        stopMusicBtn.disabled = true;
        showStatus('⏹️ Music stopped', 'success');
      }
    });
  });

  volumeSlider.addEventListener('input', function() {
    const volume = this.value;
    volumeValue.textContent = volume + '%';
    chrome.runtime.sendMessage({
      action: "setVolume",
      volume: volume / 100
    });
  });

  // Load music state on popup open
  chrome.runtime.sendMessage({action: "getMusicState"}, (response) => {
    if (response) {
      if (response.isPlaying) {
        musicSelect.value = response.musicType || '';
        playMusicBtn.style.display = 'none';
        pauseMusicBtn.style.display = 'flex';
        playMusicBtn.disabled = false;
        pauseMusicBtn.disabled = false;
        stopMusicBtn.disabled = false;
      }
      if (response.volume !== undefined) {
        volumeSlider.value = response.volume * 100;
        volumeValue.textContent = Math.round(response.volume * 100) + '%';
      }
    }
  });

  // Initialize with a slight delay to ensure DOM is ready
  setTimeout(() => {
    console.log("Popup fully initialized");
  }, 100);
});