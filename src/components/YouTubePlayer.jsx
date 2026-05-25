import React, { useEffect, useRef, useState } from 'react';

// Official YouTube Player API Loader
let apiLoaded = false;
let callbacks = [];

const loadYouTubeAPI = (callback) => {
  if (window.YT && window.YT.Player) {
    callback();
    return;
  }
  
  callbacks.push(callback);
  
  if (!apiLoaded) {
    apiLoaded = true;
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    const firstScriptTag = document.getElementsByTagName('script')[0];
    firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    
    window.onYouTubeIframeAPIReady = () => {
      callbacks.forEach((cb) => cb());
      callbacks = [];
    };
  }
};

export default function YouTubePlayer({
  videoId,
  isPlaying,
  volume,
  isMuted,
  seekToTime,
  onPlayerReady,
  onStateChange,
  onTimeUpdate,
  showPreview
}) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const timerRef = useRef(null);
  const [error, setError] = useState(null);

  // Initialize YT Player
  useEffect(() => {
    let active = true;

    loadYouTubeAPI(() => {
      if (!active) return;
      
      // Clean up previous player
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch (e) {
          console.error("Error destroying YT player", e);
        }
        playerRef.current = null;
      }

      const placeholder = document.createElement('div');
      placeholder.id = 'yt-player-element';
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(placeholder);
      }

      try {
        playerRef.current = new window.YT.Player(placeholder, {
          height: '100%',
          width: '100%',
          videoId: videoId || '',
          playerVars: {
            autoplay: isPlaying ? 1 : 0,
            controls: 0, // Hide controls, we will render our own neobrutalist controls
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            origin: window.location.origin
          },
          events: {
            onReady: (event) => {
              if (!active) return;
              event.target.setVolume(volume);
              if (isMuted) {
                event.target.mute();
              } else {
                event.target.unMute();
              }
              
              const videoData = event.target.getVideoData();
              const duration = event.target.getDuration();
              onPlayerReady({
                title: videoData.title || 'Unknown Video',
                author: videoData.author || 'Unknown Artist',
                duration: duration || 0,
                videoId: videoId
              });
            },
            onStateChange: (event) => {
              if (!active) return;
              
              const state = event.data;
              // YT.PlayerState: -1 = unstarted, 0 = ended, 1 = playing, 2 = paused, 3 = buffering, 5 = cued
              const playing = state === 1;
              const title = playerRef.current.getVideoData().title;
              const author = playerRef.current.getVideoData().author;
              const duration = playerRef.current.getDuration();

              onStateChange({
                isPlaying: playing,
                state: state,
                title,
                author,
                duration
              });

              if (playing) {
                startProgressTimer();
              } else {
                stopProgressTimer();
              }
            },
            onError: (event) => {
              console.error('YouTube Player Error:', event.data);
              setError(`Player error (code: ${event.data})`);
            }
          }
        });
      } catch (err) {
        console.error('Failed to create YouTube player:', err);
        setError('Failed to load YouTube Player. Make sure your browser allows iframes.');
      }
    });

    return () => {
      active = false;
      stopProgressTimer();
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch (e) {
          // ignore
        }
      }
    };
  }, [videoId]);

  // Sync state settings (Play/Pause, Volume, Mute, Seek)
  useEffect(() => {
    if (!playerRef.current || !playerRef.current.getPlayerState) return;
    
    try {
      const state = playerRef.current.getPlayerState();
      
      if (isPlaying && state !== 1) {
        playerRef.current.playVideo();
      } else if (!isPlaying && state === 1) {
        playerRef.current.pauseVideo();
      }
    } catch (e) {
      // ignore
    }
  }, [isPlaying]);

  useEffect(() => {
    if (!playerRef.current || !playerRef.current.setVolume) return;
    try {
      playerRef.current.setVolume(volume);
    } catch (e) {}
  }, [volume]);

  useEffect(() => {
    if (!playerRef.current || !playerRef.current.mute) return;
    try {
      if (isMuted) {
        playerRef.current.mute();
      } else {
        playerRef.current.unMute();
      }
    } catch (e) {}
  }, [isMuted]);

  useEffect(() => {
    if (seekToTime !== null && playerRef.current && playerRef.current.seekTo) {
      try {
        playerRef.current.seekTo(seekToTime, true);
      } catch (e) {}
    }
  }, [seekToTime]);

  const startProgressTimer = () => {
    stopProgressTimer();
    timerRef.current = setInterval(() => {
      if (playerRef.current && playerRef.current.getCurrentTime) {
        try {
          const currentTime = playerRef.current.getCurrentTime();
          onTimeUpdate(currentTime);
        } catch (e) {}
      }
    }, 500);
  };

  const stopProgressTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <div 
      className="neo-box" 
      style={{ 
        width: '100%', 
        height: showPreview ? '180px' : '0px', 
        overflow: 'hidden',
        background: '#000',
        marginBottom: showPreview ? '20px' : '0px',
        border: showPreview ? 'var(--neo-border-width) solid var(--neo-black)' : 'none',
        boxShadow: showPreview ? 'var(--neo-shadow-offset) var(--neo-shadow-offset) 0px 0px var(--neo-black)' : 'none',
        display: showPreview ? 'block' : 'none'
      }}
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
        <div id="yt-player-element"></div>
      </div>
      {error && (
        <div style={{ color: '#ef4444', padding: '10px', fontSize: '0.85rem' }}>
          {error}
        </div>
      )}
    </div>
  );
}
