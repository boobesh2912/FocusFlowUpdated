// FocusFlow Background Script - Fixed 2025
console.log("FocusFlow background script loaded");

let isUpdating = false;

// Music player state
let musicAudio = null;
let currentMusicType = null;
let currentVolume = 0.5;
let isPlaying = false;

// Focus music URLs (using royalty-free audio sources)
const musicUrls = {
  lofi: 'https://cdn.pixabay.com/audio/2022/05/27/audio_1808fbf07a.mp3', // Lofi study music
  rain: 'https://cdn.pixabay.com/audio/2022/03/10/audio_4e3f3f5d2f.mp3', // Rain sounds
  nature: 'https://cdn.pixabay.com/audio/2022/03/15/audio_c8c8b3f22c.mp3', // Nature sounds
  whitenoise: 'https://cdn.pixabay.com/audio/2021/08/04/audio_0625c1539c.mp3', // White noise
  piano: 'https://cdn.pixabay.com/audio/2022/03/23/audio_2f2e3b0c2e.mp3' // Calm piano
};

// Initialize on install
chrome.runtime.onInstalled.addListener(() => {
  console.log("FocusFlow installed");
  
  // Get existing settings first, then merge with defaults
  chrome.storage.sync.get(null, (existingSettings) => {
    const defaultSettings = {
      blockingEnabled: true,
      youtubeFocusEnabled: true,
      showFloatingTimer: false,
      blockList: [],
      timerDuration: 25,
      blockedSites: [
        "facebook.com",
        "instagram.com", 
        "tiktok.com",
        "twitter.com",
        "reddit.com",
        "netflix.com",
        "discord.com",
        "twitch.tv"
      ],
      blockYouTubeShorts: true,
      // NEW v1.3.0 defaults
      hideYouTubeComments: true,  // Hide comments by default
      universalNotesEnabled: false,
      universalTimerEnabled: false,
      theme: 'dark',
      breakRemindersEnabled: false
    };
    
    // Merge: keep existing settings, add missing defaults
    const mergedSettings = { ...defaultSettings, ...existingSettings };
    
    chrome.storage.sync.set(mergedSettings, () => {
      console.log("Default settings set:", mergedSettings);
      updateBlockingRules();
    });
  });
});

// Handle messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Background received:", message.action);
  
  switch (message.action) {
    case "getSettings":
      chrome.storage.sync.get([
        'blockingEnabled', 
        'youtubeFocusEnabled', 
        'showFloatingTimer',
        'blockList',
        'blockedSites',
        'timerDuration',
        'universalNotesEnabled',
        'universalTimerEnabled',
        'theme',
        'breakRemindersEnabled',
        'blockYouTubeShorts'
      ], sendResponse);
      return true;
      
    case "saveSettings":
      chrome.storage.sync.set(message.settings, () => {
        sendResponse({success: true});
        if (message.settings.blockingEnabled !== undefined || 
            message.settings.blockList !== undefined ||
            message.settings.blockedSites !== undefined) {
          updateBlockingRules();
        }
      });
      return true;
      
    case "updateBlockingRules":
      updateBlockingRules().then(() => {
        sendResponse({success: true});
      });
      return true;
      
    case "playMusic":
      playMusic(message.musicType, message.volume);
      sendResponse({success: true});
      return true;
      
    case "pauseMusic":
      pauseMusic();
      sendResponse({success: true});
      return true;
      
    case "stopMusic":
      stopMusic();
      sendResponse({success: true});
      return true;
      
    case "setVolume":
      setVolume(message.volume);
      sendResponse({success: true});
      return true;
      
    case "getMusicState":
      sendResponse({
        isPlaying: isPlaying,
        musicType: currentMusicType,
        volume: currentVolume
      });
      return true;
  }
});

// FIXED: Proper website blocking without over-blocking
async function updateBlockingRules() {
  if (isUpdating) {
    console.log("🔄 Update already in progress, skipping...");
    return;
  }
  
  isUpdating = true;
  
  try {
    console.log("🛡️ Updating blocking rules...");
    
    const result = await chrome.storage.sync.get(['blockingEnabled', 'blockedSites', 'blockList', 'blockYouTubeShorts']);
    
    // Remove all existing rules first
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const existingRuleIds = existingRules.map(rule => rule.id);
    
    if (existingRuleIds.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: existingRuleIds
      });
    }
    
    const rules = [];
    let ruleId = 1;
    
    // Add YouTube Shorts blocking rule if enabled
    if (result.blockYouTubeShorts !== false) {
      rules.push({
        id: ruleId++,
        priority: 1,
        action: { type: "block" },
        condition: {
          urlFilter: "*://www.youtube.com/shorts/*",
          resourceTypes: ["main_frame"]
        }
      });
      console.log("✅ Added YouTube Shorts blocking rule");
    }
    
    // Add new rules only if blocking is enabled
    if (result.blockingEnabled && result.blockedSites && result.blockedSites.length > 0) {
      // Combine default blocked sites and custom block list
      const allSitesToBlock = [...new Set([...result.blockedSites, ...(result.blockList || [])])];
      
      console.log("Sites to block:", allSitesToBlock);
      
      allSitesToBlock.forEach((site) => {
        const cleanSite = site.trim().toLowerCase();
        
        // Validate domain format
        if (!cleanSite || !cleanSite.includes('.') || cleanSite.includes(' ')) {
          console.warn(`Skipping invalid domain: ${cleanSite}`);
          return;
        }
        
        // Create blocking rule for the domain and subdomains
        rules.push({
          id: ruleId++,
          priority: 1,
          action: { type: "block" },
          condition: {
            urlFilter: `||${cleanSite}`,
            resourceTypes: ["main_frame"]
          }
        });
        
        console.log(`✅ Added rule for: ${cleanSite}`);
      });
    }
    
    if (rules.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        addRules: rules
      });
      console.log(`✅ Successfully applied ${rules.length} blocking rules`);
    } else {
      console.log("❌ Website blocking is disabled or no sites to block");
    }
  } catch (error) {
    console.error("🚨 Error updating blocking rules:", error);
  } finally {
    isUpdating = false;
  }
}

// Update blocking rules when extension starts
updateBlockingRules();

// Create offscreen document for audio playback
async function setupOffscreenDocument() {
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT']
  });

  if (existingContexts.length > 0) {
    return;
  }

  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['AUDIO_PLAYBACK'],
    justification: 'Playing focus music for productivity'
  });
}

// Music player functions
async function playMusic(musicType, volume) {
  console.log(`🎵 Playing music: ${musicType}`);
  
  try {
    await setupOffscreenDocument();
    
    currentMusicType = musicType;
    currentVolume = volume !== undefined ? volume : currentVolume;
    
    // Send message to offscreen document
    chrome.runtime.sendMessage({
      action: 'playMusic',
      musicType: musicType,
      volume: currentVolume
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('❌ Runtime error:', chrome.runtime.lastError.message);
        isPlaying = false;
        return;
      }
      
      if (response && response.success) {
        isPlaying = true;
        console.log('✅ Music playing successfully');
      } else {
        console.error('❌ Error playing music:', response?.error || 'Unknown error');
        isPlaying = false;
      }
    });
  } catch (error) {
    console.error('❌ Error setting up audio:', error);
  }
}

async function pauseMusic() {
  console.log('⏸️ Pausing music');
  
  chrome.runtime.sendMessage({
    action: 'pauseMusic'
  }, (response) => {
    if (response && response.success) {
      isPlaying = false;
    }
  });
}

async function stopMusic() {
  console.log('⏹️ Stopping music');
  
  chrome.runtime.sendMessage({
    action: 'stopMusic'
  }, (response) => {
    if (response && response.success) {
      isPlaying = false;
      currentMusicType = null;
    }
  });
}

function setVolume(volume) {
  currentVolume = volume;
  
  chrome.runtime.sendMessage({
    action: 'setVolume',
    volume: volume
  });
  
  console.log(`🔊 Volume set to: ${Math.round(volume * 100)}%`);
}