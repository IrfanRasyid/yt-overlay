import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, Pause, SkipForward, Volume2, VolumeX, Link, Copy, 
  ExternalLink, RotateCcw, Image, Eye, EyeOff, Music, Settings, Check
} from 'lucide-react';
import YouTubePlayer from './YouTubePlayer';

const COLOR_PALETTES = [
  { id: 'yellow', name: 'Neon Yellow', hex: '#FFDE4D', text: '#000000' },
  { id: 'cyan', name: 'Electric Cyan', hex: '#38BDF8', text: '#000000' },
  { id: 'green', name: 'Lime Green', hex: '#4ADE80', text: '#000000' },
  { id: 'pink', name: 'Hot Pink', hex: '#FF6B8B', text: '#ffffff' },
  { id: 'purple', name: 'Psyche Purple', hex: '#A78BFA', text: '#000000' },
  { id: 'orange', name: 'Vibrant Orange', hex: '#FB923C', text: '#000000' },
  { id: 'white', name: 'Clean White', hex: '#ffffff', text: '#000000' },
  { id: 'dark', name: 'Neo Dark', hex: '#1e1f29', text: '#ffffff' },
];

const PRESETS = [
  {
    title: "Lofi Hip Hop Radio 📚 Beats to Relax/Study to",
    author: "Lofi Girl",
    videoId: "jfKfPfyJRdk",
    thumbnail: "https://img.youtube.com/vi/jfKfPfyJRdk/hqdefault.jpg",
    duration: 36000,
  },
  {
    title: "Synthwave Radio 🌌 Chill Synth Beats",
    author: "Lofi Girl Synthwave",
    videoId: "4xDzrJKXOOY",
    thumbnail: "https://img.youtube.com/vi/4xDzrJKXOOY/hqdefault.jpg",
    duration: 36000,
  },
  {
    title: "Coffee Shop Ambient Lofi Beats",
    author: "Coffee Shop Beats",
    videoId: "5qap5aO4i9A",
    thumbnail: "https://img.youtube.com/vi/5qap5aO4i9A/hqdefault.jpg",
    duration: 7200,
  },
  {
    title: "Synthwave Retro Future Mix",
    author: "Dynatron",
    videoId: "2mD5xXP70u4",
    thumbnail: "https://img.youtube.com/vi/2mD5xXP70u4/hqdefault.jpg",
    duration: 3200,
  }
];

const MOCK_IMAGES = [
  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&q=80",
  "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80",
  "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=400&q=80",
  "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&q=80"
];

function getYouTubeId(url) {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
}

export default function Dashboard({ initialWidgetState, onWidgetStateChange }) {
  // Sync state with parent (App.jsx)
  const state = initialWidgetState;
  const setState = onWidgetStateChange;

  // Local controller states
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [showYtPreview, setShowYtPreview] = useState(true);
  const [seekValue, setSeekValue] = useState(null); // to trigger seek inside YouTubePlayer
  const [copied, setCopied] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);
  const [simTimer, setSimTimer] = useState(null);

  // Broadcast Channel setup
  const broadcastChannelRef = useRef(null);

  useEffect(() => {
    // Create BroadcastChannel for real-time overlay sync
    broadcastChannelRef.current = new BroadcastChannel('amuse_youtube_sync');

    // Listen for requests from newly opened overlay tabs
    broadcastChannelRef.current.onmessage = (event) => {
      if (event.data && event.data.type === 'REQUEST_STATE') {
        sendBroadcastState();
      }
    };

    return () => {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
    };
  }, [state]);

  // Poll the sync API to fetch updates from YouTube tab
  useEffect(() => {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const syncUrl = isLocal ? '/api/sync' : 'http://localhost:5173/api/sync';

    const interval = setInterval(() => {
      fetch(syncUrl)
        .then(res => {
          if (!res.ok) throw new Error('API not available');
          return res.json();
        })
        .then(data => {
          if (data && data.videoId) {
            setState(prev => {
              // Avoid loops: check if there are actual changes
              if (
                prev.videoId === data.videoId &&
                prev.isPlaying === data.isPlaying &&
                Math.abs(prev.currentTime - data.currentTime) < 2 &&
                prev.title === data.title
              ) {
                return prev;
              }
              return {
                ...prev,
                videoId: data.videoId,
                title: data.title,
                author: data.author,
                duration: data.duration,
                currentTime: data.currentTime,
                isPlaying: data.isPlaying,
                thumbnail: data.thumbnail,
                mode: 'real'
              };
            });
          }
        })
        .catch(() => {
          // ignore offline/restart errors silently
        });
    }, 1200);

    return () => clearInterval(interval);
  }, []);

  // Helper to send states to widget overlay
  const sendBroadcastState = () => {
    if (broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage({
        type: 'UPDATE_STATE',
        payload: state
      });
    }
  };

  // Whenever state details update, broadcast them to overlay
  useEffect(() => {
    sendBroadcastState();
  }, [
    state.title, state.author, state.isPlaying, state.currentTime, 
    state.duration, state.thumbnail, state.theme, state.layout, 
    state.coverShape, state.showVisualizer, state.showTime, 
    state.showServiceIcon, state.marqueeSpeed, state.mode, state.accentColor
  ]);

  // Handle local simulated progress ticking
  useEffect(() => {
    let interval = null;
    if (state.isPlaying && state.mode === 'simulated') {
      interval = setInterval(() => {
        setState(prev => {
          const nextTime = prev.currentTime + 1;
          if (nextTime >= prev.duration) {
            return { ...prev, currentTime: 0, isPlaying: false };
          }
          // Broadcast local simulated time
          if (broadcastChannelRef.current) {
            broadcastChannelRef.current.postMessage({
              type: 'UPDATE_TIME',
              payload: { currentTime: nextTime }
            });
          }
          return { ...prev, currentTime: nextTime };
        });
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [state.isPlaying, state.mode, state.duration]);

  // Parse YouTube URL input and load it
  const handleLoadVideo = () => {
    const videoId = getYouTubeId(youtubeUrl);
    if (videoId) {
      setState(prev => ({
        ...prev,
        videoId: videoId,
        mode: 'real',
        currentTime: 0,
        isPlaying: true,
        thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      }));
      setYoutubeUrl('');
    } else {
      alert("Format URL YouTube tidak valid! Masukkan URL penuh atau format share (youtu.be)");
    }
  };

  // Preset loading helper
  const handleLoadPreset = (preset) => {
    setState(prev => ({
      ...prev,
      videoId: preset.videoId,
      title: preset.title,
      author: preset.author,
      duration: preset.duration,
      thumbnail: preset.thumbnail,
      mode: 'real',
      currentTime: 0,
      isPlaying: true
    }));
  };

  // Player callbacks (real mode)
  const handlePlayerReady = (metadata) => {
    setState(prev => ({
      ...prev,
      title: metadata.title,
      author: metadata.author,
      duration: metadata.duration,
      currentTime: 0
    }));
  };

  const handleStateChange = (playerState) => {
    setState(prev => ({
      ...prev,
      isPlaying: playerState.isPlaying,
      title: playerState.title || prev.title,
      author: playerState.author || prev.author,
      duration: playerState.duration || prev.duration
    }));
  };

  const handleTimeUpdate = (time) => {
    setState(prev => {
      // Periodic Broadcast of time to keep in sync
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'UPDATE_TIME',
          payload: { currentTime: Math.floor(time) }
        });
      }
      return {
        ...prev,
        currentTime: Math.floor(time)
      };
    });
  };

  // Control Actions
  const togglePlay = () => {
    setState(prev => ({ ...prev, isPlaying: !prev.isPlaying }));
  };

  const toggleMute = () => {
    setState(prev => ({ ...prev, isMuted: !prev.isMuted }));
  };

  const handleVolumeChange = (e) => {
    const vol = parseInt(e.target.value, 10);
    setState(prev => ({ ...prev, volume: vol }));
  };

  const handleSeek = (e) => {
    const time = parseInt(e.target.value, 10);
    if (state.mode === 'real') {
      setSeekValue(time);
      // reset seekValue in next tick
      setTimeout(() => setSeekValue(null), 50);
    }
    setState(prev => ({ ...prev, currentTime: time }));
  };

  const handleSelectMockImage = (url) => {
    setState(prev => ({ ...prev, thumbnail: url }));
  };

  // Format second timer
  const formatTime = (secs) => {
    if (isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Copy Overlay URL to clipboard
  const getWidgetUrl = () => {
    const params = new URLSearchParams({
      theme: state.theme,
      layout: state.layout,
      coverShape: state.coverShape,
      showVisualizer: state.showVisualizer ? '1' : '0',
      showTime: state.showTime ? '1' : '0',
      showServiceIcon: state.showServiceIcon ? '1' : '0',
      marqueeSpeed: state.marqueeSpeed,
    });
    return `${window.location.origin}${window.location.pathname}#/widget?${params.toString()}`;
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(getWidgetUrl());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const syncTargetOrigin = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? window.location.origin
    : 'http://localhost:5173';

  const userscriptCode = `// ==UserScript==
// @name         Amuse Auto-Sync YouTube Widget
// @namespace    http://tampermonkey.net/
// @version      1.5
// @description  Sync currently playing YouTube/YouTube Music media with Amuse Neobrutalist Widget
// @match        https://www.youtube.com/*
// @match        https://music.youtube.com/*
// @grant        GM_xmlhttpRequest
// @connect      localhost
// @connect      127.0.0.1
// @connect      ${window.location.hostname}
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';
    
    console.log('[Amuse Sync] Script loaded with GM_xmlhttpRequest support!');
    
    let lastSent = { videoId: '', isPlaying: false, currentTime: -99 };
    
    setInterval(() => {
        const video = document.querySelector('video');
        if (!video) return;
        
        let videoId = '';
        if (window.location.host.includes('music.youtube.com')) {
            const params = new URLSearchParams(window.location.search);
            videoId = params.get('v');
        } else {
            const params = new URLSearchParams(window.location.search);
            videoId = params.get('v');
            if (!videoId && window.location.pathname.startsWith('/embed/')) {
                videoId = window.location.pathname.split('/')[2];
            }
        }
        
        if (!videoId) return;
        
        let title = '';
        let author = '';
        
        if (window.location.host.includes('music.youtube.com')) {
            title = document.querySelector('.title.ytmusic-player-bar')?.textContent?.trim() || '';
            const bylineA = document.querySelector('.byline.ytmusic-player-bar a');
            author = bylineA ? bylineA.textContent?.trim() : (document.querySelector('.byline.ytmusic-player-bar')?.textContent?.trim() || '');
            author = author.split('•')[0]?.trim() || author;
        } else {
            title = document.querySelector('ytd-watch-metadata h1 yt-formatted-string')?.textContent?.trim() || 
                    document.querySelector('.title.ytd-video-primary-info-renderer')?.textContent?.trim() || 
                    document.title.replace(' - YouTube', '');
            author = document.querySelector('ytd-watch-metadata #owner-name a')?.textContent?.trim() || 
                     document.querySelector('.ytd-channel-name a')?.textContent?.trim() || '';
        }
        
        if (!title) return;
        
        const isPlaying = !video.paused;
        const currentTime = Math.floor(video.currentTime || 0);
        const duration = Math.floor(video.duration || 0);
        
        const hasChanged = 
            lastSent.videoId !== videoId || 
            lastSent.isPlaying !== isPlaying || 
            Math.abs(lastSent.currentTime - currentTime) >= 2;
            
        if (hasChanged || isPlaying) {
            const state = {
                videoId,
                title,
                author,
                duration,
                currentTime,
                isPlaying,
                thumbnail: \`https://img.youtube.com/vi/\${videoId}/hqdefault.jpg\`
            };
            
            console.log('[Amuse Sync] Sending update to server:', title, 'by', author, \`[\${currentTime}s / \${duration}s] (Playing: \${isPlaying})\`);
            
            // Send to Vite connect-middleware REST API.
            // Bypasses browser iframe and connect-src CSP restrictions using TM's privileged API.
            GM_xmlhttpRequest({
                method: "POST",
                url: "${syncTargetOrigin}/api/sync",
                data: JSON.stringify(state),
                headers: {
                    "Content-Type": "application/json"
                },
                onload: function(response) {
                    console.log('[Amuse Sync] Server accepted update successfully:', response.responseText);
                    lastSent = { videoId, isPlaying, currentTime };
                },
                onerror: function(err) {
                    console.error("[Amuse Sync] Error connecting to server.", err);
                }
            });
        }
    }, 1000);
})();`;

  const handleCopyScript = () => {
    navigator.clipboard.writeText(userscriptCode);
    setScriptCopied(true);
    setTimeout(() => setScriptCopied(false), 2000);
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '30px 20px', width: '100%' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }} className="neo-box" style={{ padding: '20px', backgroundColor: 'var(--neo-yellow)', border: '4px solid #000', boxShadow: '5px 5px 0px #000', marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '2.2rem', textTransform: 'uppercase' }}>📢 AMUSE NEO-PLAYER</h1>
          <p style={{ margin: '5px 0 0', fontWeight: '500' }}>Widget Now Playing YouTube & Simulator dengan Tema Neo-Brutalism</p>
        </div>
        <a 
          href={getWidgetUrl()} 
          target="_blank" 
          rel="noreferrer" 
          className="neo-btn btn-white"
          style={{ textDecoration: 'none' }}
        >
          Buka Overlay <ExternalLink size={16} />
        </a>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '30px', alignItems: 'start' }}>
        
        {/* LEFT COLUMN: Media Controller & Input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          
          {/* YouTube Load Form */}
          <section className="neo-box" style={{ padding: '25px', backgroundColor: '#ffffff' }}>
            <h2 style={{ fontSize: '1.4rem', borderBottom: '3px solid #000', paddingBottom: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Link size={20} /> Input YouTube Link
            </h2>
            <div style={{ display: 'flex', gap: '10px', flexDirection: 'column' }}>
              <input 
                type="text" 
                placeholder="Paste link video YouTube (e.g. https://www.youtube.com/...)" 
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                className="neo-input"
              />
              <div style={{ display: 'flex', gap: '10px', marginTop: '5px' }}>
                <button onClick={handleLoadVideo} className="neo-btn btn-cyan" style={{ flex: 1 }}>
                  Muat Video
                </button>
                <button 
                  onClick={() => setState(prev => ({ ...prev, mode: prev.mode === 'real' ? 'simulated' : 'real' }))} 
                  className={`neo-btn ${state.mode === 'simulated' ? 'btn-pink' : 'btn-white'}`}
                  style={{ flex: 1 }}
                >
                  {state.mode === 'simulated' ? 'Mode: Simulasi' : 'Mode: YT Player'}
                </button>
              </div>
            </div>
          </section>

          {/* YouTube Hidden/Preview Player */}
          {state.mode === 'real' && (
            <section className="neo-box" style={{ padding: '25px', backgroundColor: '#ffffff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <h3 style={{ margin: 0, fontSize: '1.2rem' }}>📺 Video Player Preview</h3>
                <button 
                  onClick={() => setShowYtPreview(!showYtPreview)} 
                  className="neo-btn btn-white" 
                  style={{ padding: '5px 10px', fontSize: '0.8rem', boxShadow: '2px 2px 0px #000' }}
                >
                  {showYtPreview ? <EyeOff size={14} /> : <Eye size={14} />} {showYtPreview ? 'Sembunyikan' : 'Tampilkan'}
                </button>
              </div>

              <YouTubePlayer 
                videoId={state.videoId}
                isPlaying={state.isPlaying}
                volume={state.volume}
                isMuted={state.isMuted}
                seekToTime={seekValue}
                onPlayerReady={handlePlayerReady}
                onStateChange={handleStateChange}
                onTimeUpdate={handleTimeUpdate}
                showPreview={showYtPreview}
              />
            </section>
          )}

          {/* Controls Panel */}
          <section className="neo-box" style={{ padding: '25px', backgroundColor: '#ffffff' }}>
            <h2 style={{ fontSize: '1.4rem', borderBottom: '3px solid #000', paddingBottom: '10px', marginBottom: '20px' }}>
              🎛️ Control Panel
            </h2>

            {state.mode === 'simulated' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px', padding: '15px', border: '3px dashed #000', backgroundColor: '#fffdf5' }}>
                <span className="neo-badge badge-pink" style={{ alignSelf: 'flex-start' }}>Pengaturan Simulasi</span>
                <div>
                  <label style={{ fontWeight: '700', fontSize: '0.85rem' }}>Judul Track / Video:</label>
                  <input 
                    type="text" 
                    value={state.title} 
                    onChange={(e) => setState(prev => ({ ...prev, title: e.target.value }))}
                    className="neo-input"
                    style={{ padding: '6px 10px', marginTop: '4px' }}
                  />
                </div>
                <div>
                  <label style={{ fontWeight: '700', fontSize: '0.85rem' }}>Penyanyi / Channel:</label>
                  <input 
                    type="text" 
                    value={state.author} 
                    onChange={(e) => setState(prev => ({ ...prev, author: e.target.value }))}
                    className="neo-input"
                    style={{ padding: '6px 10px', marginTop: '4px' }}
                  />
                </div>
                <div>
                  <label style={{ fontWeight: '700', fontSize: '0.85rem' }}>Total Durasi (Detik):</label>
                  <input 
                    type="number" 
                    value={state.duration} 
                    onChange={(e) => setState(prev => ({ ...prev, duration: parseInt(e.target.value, 10) || 100 }))}
                    className="neo-input"
                    style={{ padding: '6px 10px', marginTop: '4px' }}
                  />
                </div>
                <div>
                  <label style={{ fontWeight: '700', fontSize: '0.85rem', display: 'block', marginBottom: '6px' }}>Pilih Cover (Unsplash):</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {MOCK_IMAGES.map((imgUrl, idx) => (
                      <button 
                        key={idx} 
                        onClick={() => handleSelectMockImage(imgUrl)}
                        style={{ 
                          width: '45px', 
                          height: '45px', 
                          borderRadius: '0', 
                          border: state.thumbnail === imgUrl ? '3px solid #000' : '1px solid #777', 
                          padding: 0,
                          cursor: 'pointer',
                          overflow: 'hidden',
                          transform: state.thumbnail === imgUrl ? 'scale(1.05)' : 'none'
                        }}
                      >
                        <img src={imgUrl} alt="Preset Art" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </button>
                    ))}
                    <button 
                      onClick={() => {
                        const url = prompt("Masukkan URL Gambar Cover:");
                        if (url) handleSelectMockImage(url);
                      }}
                      className="neo-btn btn-white" 
                      style={{ width: '45px', height: '45px', padding: 0, boxShadow: '2px 2px 0px #000' }}
                    >
                      <Image size={18} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Media Information Card */}
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', marginBottom: '20px', padding: '12px', border: '3px solid #000', background: '#fcfcfc' }}>
              <div style={{ width: '70px', height: '70px', border: '3px solid #000', overflow: 'hidden', flexShrink: 0 }}>
                {state.thumbnail ? (
                  <img src={state.thumbnail} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: '100%', height: '100%', background: '#eee', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Music size={24} />
                  </div>
                )}
              </div>
              <div style={{ overflow: 'hidden', flex: 1 }}>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px' }}>
                  <span className={`neo-badge ${state.mode === 'real' ? 'badge-yellow' : 'badge-pink'}`} style={{ fontSize: '0.65rem', padding: '2px 6px', transform: 'none' }}>
                    {state.mode === 'real' ? 'LIVE YT' : 'SIMULATION'}
                  </span>
                  {state.isPlaying && <span style={{ color: '#22c55e', fontSize: '0.75rem', fontWeight: '700', animation: 'eqBounce 0.5s ease infinite alternate' }}>● PLAYING</span>}
                </div>
                <h4 style={{ margin: 0, fontSize: '1rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{state.title || "Ready to Play"}</h4>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#555', fontWeight: '600' }}>{state.author || "No Artist"}</p>
              </div>
            </div>

            {/* Timeline Progress */}
            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: '700', marginBottom: '4px' }}>
                <span>{formatTime(state.currentTime)}</span>
                <span>{formatTime(state.duration)}</span>
              </div>
              <input 
                type="range" 
                min={0} 
                max={state.duration || 100} 
                value={state.currentTime} 
                onChange={handleSeek}
                style={{
                  width: '100%',
                  accentColor: '#000000',
                  height: '8px',
                  borderRadius: '0',
                  outline: 'none',
                  border: '2px solid #000',
                  cursor: 'pointer'
                }}
              />
            </div>

            {/* Playback Button Actions */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <button 
                onClick={togglePlay} 
                className={`neo-btn ${state.isPlaying ? 'btn-pink' : 'btn-green'}`} 
                style={{ flex: 2, minWidth: '120px' }}
              >
                {state.isPlaying ? <Pause size={18} /> : <Play size={18} />}
                {state.isPlaying ? 'PAUSE' : 'PLAY'}
              </button>
              
              <button onClick={toggleMute} className="neo-btn btn-white" style={{ width: '50px' }}>
                {state.isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>

              <button 
                onClick={() => {
                  if (state.mode === 'real') {
                    setSeekValue(0);
                    setTimeout(() => setSeekValue(null), 50);
                  }
                  setState(prev => ({ ...prev, currentTime: 0 }));
                }} 
                className="neo-btn btn-white" 
                style={{ flex: 1 }}
              >
                <RotateCcw size={16} /> RESET
              </button>
            </div>

            {/* Volume Slider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginTop: '20px' }}>
              <span style={{ fontWeight: '700', fontSize: '0.85rem' }}>VOLUME:</span>
              <input 
                type="range" 
                min={0} 
                max={100} 
                value={state.volume} 
                onChange={handleVolumeChange} 
                style={{ 
                  flex: 1, 
                  accentColor: '#000000',
                  height: '6px',
                  border: '2px solid #000',
                  outline: 'none'
                }} 
              />
              <span style={{ fontWeight: '800', width: '30px', fontSize: '0.85rem' }}>{state.volume}%</span>
            </div>
          </section>

          {/* Quick presets */}
          <section className="neo-box" style={{ padding: '25px', backgroundColor: '#ffffff' }}>
            <h2 style={{ fontSize: '1.4rem', borderBottom: '3px solid #000', paddingBottom: '10px', marginBottom: '20px' }}>
              🎵 Quick Preset Playlists
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {PRESETS.map((preset, idx) => (
                <button 
                  key={idx} 
                  onClick={() => handleLoadPreset(preset)}
                  className="neo-box neo-box-interactive"
                  style={{ 
                    padding: '12px', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '12px', 
                    textAlign: 'left',
                    background: state.videoId === preset.videoId && state.mode === 'real' ? 'var(--neo-yellow)' : '#fff',
                    border: '3px solid #000',
                    cursor: 'pointer',
                    boxShadow: '3px 3px 0px #000',
                    width: '100%'
                  }}
                >
                  <img src={preset.thumbnail} alt="" style={{ width: '40px', height: '40px', objectFit: 'cover', border: '2px solid #000' }} />
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontWeight: '700', fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{preset.title}</div>
                    <div style={{ fontSize: '0.75rem', color: '#555' }}>{preset.author}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>

        </div>

        {/* RIGHT COLUMN: Style customizer & Overlay integration */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          
          {/* Style Settings */}
          <section className="neo-box" style={{ padding: '25px', backgroundColor: '#ffffff' }}>
            <h2 style={{ fontSize: '1.4rem', borderBottom: '3px solid #000', paddingBottom: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Settings size={20} /> Widget Styles
            </h2>

            {/* Accent Theme Picker */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ fontWeight: '800', fontSize: '0.9rem', display: 'block', marginBottom: '8px' }}>🎨 Theme Color Palette:</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                {COLOR_PALETTES.map((color) => (
                  <button 
                    key={color.id} 
                    onClick={() => setState(prev => ({ ...prev, theme: color.id }))}
                    style={{ 
                      backgroundColor: color.hex, 
                      color: color.text,
                      border: '3px solid #000',
                      padding: '8px 4px',
                      fontFamily: 'var(--font-heading)',
                      fontWeight: '800',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      boxShadow: state.theme === color.id ? '2px 2px 0px #000' : 'none',
                      transform: state.theme === color.id ? 'translate(2px, 2px)' : 'none',
                      position: 'relative'
                    }}
                  >
                    {color.name}
                    {state.theme === color.id && (
                      <span style={{
                        position: 'absolute',
                        top: '-6px',
                        right: '-6px',
                        background: '#000',
                        color: '#fff',
                        borderRadius: '50%',
                        width: '16px',
                        height: '16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '9px',
                        border: '1px solid #fff'
                      }}><Check size={10} /></span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Layout Picker */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ fontWeight: '800', fontSize: '0.9rem', display: 'block', marginBottom: '8px' }}>📐 Layout Preset:</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button 
                  onClick={() => setState(prev => ({ ...prev, layout: 'card' }))}
                  className={`neo-btn ${state.layout === 'card' ? 'btn-yellow' : 'btn-white'}`}
                  style={{ fontSize: '0.8rem', padding: '8px' }}
                >
                  🎴 Classic Card
                </button>
                <button 
                  onClick={() => setState(prev => ({ ...prev, layout: 'compact' }))}
                  className={`neo-btn ${state.layout === 'compact' ? 'btn-yellow' : 'btn-white'}`}
                  style={{ fontSize: '0.8rem', padding: '8px' }}
                >
                  🏷️ Compact Bar
                </button>
                <button 
                  onClick={() => setState(prev => ({ ...prev, layout: 'vinyl' }))}
                  className={`neo-btn ${state.layout === 'vinyl' ? 'btn-yellow' : 'btn-white'}`}
                  style={{ fontSize: '0.8rem', padding: '8px' }}
                >
                  💿 Vinyl Rotator
                </button>
                <button 
                  onClick={() => setState(prev => ({ ...prev, layout: 'cassette' }))}
                  className={`neo-btn ${state.layout === 'cassette' ? 'btn-yellow' : 'btn-white'}`}
                  style={{ fontSize: '0.8rem', padding: '8px' }}
                >
                  📻 Retro Cassette
                </button>
              </div>
            </div>

            {/* Cover art Shape */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ fontWeight: '800', fontSize: '0.9rem', display: 'block', marginBottom: '8px' }}>🖼️ Cover Art Shape:</label>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  onClick={() => setState(prev => ({ ...prev, coverShape: 'square' }))}
                  className={`neo-btn ${state.coverShape === 'square' ? 'btn-cyan' : 'btn-white'}`}
                  style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                >
                  ⏹️ Sharp Square
                </button>
                <button 
                  onClick={() => setState(prev => ({ ...prev, coverShape: 'round' }))}
                  className={`neo-btn ${state.coverShape === 'round' ? 'btn-cyan' : 'btn-white'}`}
                  style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                >
                  ⏺️ Neat Circle
                </button>
              </div>
            </div>

            {/* Extras Switches */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '3px solid #000', paddingTop: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: '700', fontSize: '0.85rem' }}>Bouncing Equalizer Visualizer:</span>
                <input 
                  type="checkbox" 
                  checked={state.showVisualizer} 
                  onChange={(e) => setState(prev => ({ ...prev, showVisualizer: e.target.checked }))}
                  style={{ width: '20px', height: '20px', accentColor: '#000', cursor: 'pointer' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: '700', fontSize: '0.85rem' }}>Show Duration Timestamps:</span>
                <input 
                  type="checkbox" 
                  checked={state.showTime} 
                  onChange={(e) => setState(prev => ({ ...prev, showTime: e.target.checked }))}
                  style={{ width: '20px', height: '20px', accentColor: '#000', cursor: 'pointer' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: '700', fontSize: '0.85rem' }}>Show YouTube Service Badge:</span>
                <input 
                  type="checkbox" 
                  checked={state.showServiceIcon} 
                  onChange={(e) => setState(prev => ({ ...prev, showServiceIcon: e.target.checked }))}
                  style={{ width: '20px', height: '20px', accentColor: '#000', cursor: 'pointer' }}
                />
              </div>

              <div>
                <label style={{ fontWeight: '700', fontSize: '0.85rem', display: 'block', marginBottom: '6px' }}>Marquee Scroll Speed:</label>
                <select 
                  value={state.marqueeSpeed} 
                  onChange={(e) => setState(prev => ({ ...prev, marqueeSpeed: e.target.value }))}
                  className="neo-input"
                  style={{ padding: '6px 10px', fontSize: '0.85rem', width: '100%', fontWeight: '700' }}
                >
                  <option value="slow">Slow (Kecepatan Lambat)</option>
                  <option value="normal">Normal (Sedang)</option>
                  <option value="fast">Fast (Kecepatan Cepat)</option>
                  <option value="static">Static (Tidak Bergulir)</option>
                </select>
              </div>
            </div>

          </section>

          {/* Auto-Sync via Userscript Setup */}
          <section className="neo-box" style={{ padding: '25px', backgroundColor: 'var(--neo-purple)' }}>
            <h2 style={{ fontSize: '1.4rem', borderBottom: '3px solid #000', paddingBottom: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              ⚡ Auto-Sync dengan YouTube Anda
            </h2>
            <p style={{ fontSize: '0.9rem', marginBottom: '15px', fontWeight: '600' }}>
              Sinkronkan widget ini secara otomatis dengan tab YouTube / YouTube Music yang sedang Anda buka dan dengar di browser Anda!
            </p>

            <div style={{ backgroundColor: '#ffffff', border: '3px solid #000', padding: '15px', fontSize: '0.85rem', marginBottom: '15px' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>Langkah-Langkah Pengaturan:</h4>
              <ol style={{ paddingLeft: '20px', margin: 0, fontWeight: '600', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <li>Pasang ekstensi **Tampermonkey** atau **Violentmonkey** di browser Anda.</li>
                <li>Klik tombol <strong>Salin Userscript</strong> di bawah untuk menyalin kode integrasi.</li>
                <li>Buat script baru di ekstensi Anda, tempelkan kode tersebut, lalu simpan (Save).</li>
                <li>Buka YouTube/YouTube Music di tab lain, putar musik — dashboard & overlay ini akan sinkron otomatis!</li>
              </ol>
            </div>

            <button 
              onClick={handleCopyScript} 
              className={`neo-btn ${scriptCopied ? 'btn-green' : 'btn-white'}`}
              style={{ width: '100%' }}
            >
              {scriptCopied ? <Check size={18} /> : <Copy size={18} />}
              {scriptCopied ? 'Script Berhasil Disalin!' : 'Salin Kode Userscript'}
            </button>
          </section>

          {/* OBS / Streaming Setup Instructions */}
          <section className="neo-box" style={{ padding: '25px', backgroundColor: '#ffffff' }}>
            <h2 style={{ fontSize: '1.4rem', borderBottom: '3px solid #000', paddingBottom: '10px', marginBottom: '20px' }}>
              📡 OBS Stream Overlay Link
            </h2>
            <p style={{ fontSize: '0.9rem', marginBottom: '15px', fontWeight: '500' }}>
              Salin URL di bawah ini lalu tempelkan sebagai <strong>Browser Source</strong> di OBS Studio atau software streaming Anda:
            </p>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '15px' }}>
              <input 
                type="text" 
                readOnly 
                value={getWidgetUrl()} 
                className="neo-input"
                style={{ fontSize: '0.8rem', background: '#f5f5f5', color: '#555', fontFamily: 'monospace' }}
              />
              <button 
                onClick={handleCopyUrl} 
                className="neo-btn btn-cyan" 
                style={{ minWidth: '95px', padding: '10px' }}
              >
                {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Copy!' : 'Salin'}
              </button>
            </div>

            <div style={{ backgroundColor: '#fffdf5', border: '3px solid #000', padding: '15px', fontSize: '0.85rem' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>Panduan Pengaturan OBS:</h4>
              <ol style={{ paddingLeft: '20px', margin: 0, fontWeight: '500', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <li>Di OBS, tambahkan Source baru: pilih <strong>Browser</strong>.</li>
                <li>Tempel tautan di atas ke kolom <strong>URL</strong>.</li>
                <li>Atur Resolusi sesuai tipe layout:
                  <ul style={{ paddingLeft: '15px', marginTop: '5px' }}>
                    <li><strong>Classic Card / Vinyl:</strong> Lebar 380px, Tinggi 220px</li>
                    <li><strong>Compact Bar:</strong> Lebar 450px, Tinggi 100px</li>
                    <li><strong>Retro Cassette:</strong> Lebar 400px, Tinggi 280px</li>
                  </ul>
                </li>
                <li>Biarkan Dashboard ini tetap terbuka di browser Anda (Dashboard adalah pengontrol musik). Overlay di OBS akan sinkron otomatis!</li>
              </ol>
            </div>
          </section>

        </div>

      </div>
    </div>
  );
}
