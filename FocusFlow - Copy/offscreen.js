// Offscreen document for audio playback
console.log('FocusFlow offscreen audio player loaded');

const audioPlayer = document.getElementById('musicPlayer');

// Focus music URLs (using royalty-free audio sources)
const musicUrls = {
  lofi: 'https://cdn.pixabay.com/audio/2022/05/27/audio_1808fbf07a.mp3',
  rain: 'https://cdn.pixabay.com/audio/2022/03/10/audio_4e3f3f5d2f.mp3',
  nature: 'https://cdn.pixabay.com/audio/2022/03/15/audio_c8c8b3f22c.mp3',
  whitenoise: 'https://cdn.pixabay.com/audio/2021/08/04/audio_0625c1539c.mp3',
  piano: 'https://cdn.pixabay.com/audio/2022/03/23/audio_2f2e3b0c2e.mp3'
};

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Offscreen received:', message.action);
  
  switch (message.action) {
    case 'playMusic':
      if (musicUrls[message.musicType]) {
        audioPlayer.src = musicUrls[message.musicType];
        audioPlayer.volume = message.volume || 0.5;
        audioPlayer.loop = true; // Loop the music
        
        // Try to play with user interaction workaround
        const playPromise = audioPlayer.play();
        
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              console.log('✅ Music playing successfully');
              sendResponse({ success: true });
            })
            .catch(error => {
              console.error('❌ Error playing music:', error.name, error.message);
              
              // Handle autoplay policy error
              if (error.name === 'NotAllowedError') {
                console.log('⚠️ Autoplay blocked - user interaction required');
                sendResponse({ success: false, error: 'Autoplay blocked. Please interact with the page first.' });
              } else {
                sendResponse({ success: false, error: error.message });
              }
            });
        } else {
          sendResponse({ success: false, error: 'Play promise undefined' });
        }
      } else {
        sendResponse({ success: false, error: 'Invalid music type' });
      }
      return true;
      
    case 'pauseMusic':
      audioPlayer.pause();
      sendResponse({ success: true });
      return true;
      
    case 'stopMusic':
      audioPlayer.pause();
      audioPlayer.currentTime = 0;
      audioPlayer.src = '';
      sendResponse({ success: true });
      return true;
      
    case 'setVolume':
      audioPlayer.volume = message.volume;
      sendResponse({ success: true });
      return true;
      
    case 'getMusicState':
      sendResponse({
        isPlaying: !audioPlayer.paused,
        currentTime: audioPlayer.currentTime,
        duration: audioPlayer.duration
      });
      return true;
  }
});