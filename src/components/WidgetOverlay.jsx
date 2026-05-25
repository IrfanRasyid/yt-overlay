import React, { useState, useEffect, useRef } from 'react';
import { Music } from 'lucide-react';

// Custom YouTube Icon SVG component (as brand/social icons are removed from newer lucide versions)
const Youtube = ({ size = 24, fill = "none", color = "currentColor", strokeWidth = 2, className, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill={fill}
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={style}
  >
    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25a29 29 0 0 0-.46-5.33z" />
    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill={fill === 'none' ? 'none' : 'currentColor'} />
  </svg>
);


const THEME_COLORS = {
  yellow: { bg: '#FFDE4D', border: '#000000', text: '#000000', shadow: '#000000' },
  cyan: { bg: '#38BDF8', border: '#000000', text: '#000000', shadow: '#000000' },
  green: { bg: '#4ADE80', border: '#000000', text: '#000000', shadow: '#000000' },
  pink: { bg: '#FF6B8B', border: '#000000', text: '#ffffff', shadow: '#000000' },
  purple: { bg: '#A78BFA', border: '#000000', text: '#000000', shadow: '#000000' },
  orange: { bg: '#FB923C', border: '#000000', text: '#000000', shadow: '#000000' },
  white: { bg: '#ffffff', border: '#000000', text: '#000000', shadow: '#000000' },
  dark: { bg: '#1e1f29', border: '#ffffff', text: '#ffffff', shadow: '#000000' },
};

export default function WidgetOverlay() {
  const [data, setData] = useState({
    title: 'Amuse Ready',
    author: 'Waiting for dashboard...',
    isPlaying: false,
    currentTime: 0,
    duration: 180,
    thumbnail: '',
    mode: 'simulated',
    videoId: '',
    // Initial configs from query params (fallback)
    theme: 'yellow',
    layout: 'card',
    coverShape: 'square',
    showVisualizer: true,
    showTime: true,
    showServiceIcon: true,
    marqueeSpeed: 'normal'
  });

  const titleRef = useRef(null);
  const containerRef = useRef(null);
  const [shouldScroll, setShouldScroll] = useState(false);

  // Set transparency on body for overlay use
  useEffect(() => {
    document.body.style.backgroundColor = 'transparent';
    return () => {
      document.body.style.backgroundColor = '';
    };
  }, []);

  // Parse query parameters on load for initial config
  useEffect(() => {
    const hash = window.location.hash || '';
    const queryIndex = hash.indexOf('?');
    let urlParams = new URLSearchParams();
    if (queryIndex !== -1) {
      urlParams = new URLSearchParams(hash.substring(queryIndex));
    } else {
      urlParams = new URLSearchParams(window.location.search);
    }

    const theme = urlParams.get('theme') || 'yellow';
    const layout = urlParams.get('layout') || 'card';
    const coverShape = urlParams.get('coverShape') || 'square';
    const showVisualizer = urlParams.get('showVisualizer') !== '0';
    const showTime = urlParams.get('showTime') !== '0';
    const showServiceIcon = urlParams.get('showServiceIcon') !== '0';
    const marqueeSpeed = urlParams.get('marqueeSpeed') || 'normal';

    setData(prev => ({
      ...prev,
      theme,
      layout,
      coverShape,
      showVisualizer,
      showTime,
      showServiceIcon,
      marqueeSpeed
    }));
  }, []);

  // Listen to Broadcast Channel for updates
  useEffect(() => {
    const bc = new BroadcastChannel('amuse_youtube_sync');
    
    // Request current state immediately on load
    bc.postMessage({ type: 'REQUEST_STATE' });

    bc.onmessage = (event) => {
      if (event.data) {
        if (event.data.type === 'UPDATE_STATE') {
          setData(prev => ({
            ...prev,
            ...event.data.payload
          }));
        } else if (event.data.type === 'UPDATE_TIME') {
          setData(prev => ({
            ...prev,
            currentTime: event.data.payload.currentTime
          }));
        }
      }
    };

    return () => {
      bc.close();
    };
  }, []);

  // Poll the sync API to fetch updates from YouTube tab (for standalone overlay use)
  useEffect(() => {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const syncUrl = isLocal ? '/api/sync' : 'http://localhost:5173/api/sync';

    const interval = setInterval(() => {
      fetch(syncUrl)
        .then(res => {
          if (!res.ok) throw new Error('API not available');
          return res.json();
        })
        .then(syncData => {
          if (syncData && syncData.videoId) {
            setData(prev => {
              // Avoid loops: check if there are actual changes
              if (
                prev.videoId === syncData.videoId &&
                prev.isPlaying === syncData.isPlaying &&
                Math.abs(prev.currentTime - syncData.currentTime) < 2 &&
                prev.title === syncData.title
              ) {
                return prev;
              }
              return {
                ...prev,
                videoId: syncData.videoId,
                title: syncData.title,
                author: syncData.author,
                duration: syncData.duration,
                currentTime: syncData.currentTime,
                isPlaying: syncData.isPlaying,
                thumbnail: syncData.thumbnail,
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

  // Local clock extrapolation for smooth progress ticking
  useEffect(() => {
    let interval = null;
    if (data.isPlaying) {
      interval = setInterval(() => {
        setData(prev => {
          if (prev.currentTime >= prev.duration) {
            return { ...prev, isPlaying: false, currentTime: 0 };
          }
          return { ...prev, currentTime: prev.currentTime + 1 };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [data.isPlaying]);

  // Determine marquee scrolling based on length
  useEffect(() => {
    if (titleRef.current && containerRef.current) {
      const isOverflowing = titleRef.current.scrollWidth > containerRef.current.clientWidth;
      setShouldScroll(isOverflowing && data.marqueeSpeed !== 'static');
    } else {
      setShouldScroll(false);
    }
  }, [data.title, data.layout, data.marqueeSpeed]);

  const activeTheme = THEME_COLORS[data.theme] || THEME_COLORS.yellow;
  const isDarkPalette = data.theme === 'dark';

  const formatTime = (secs) => {
    if (isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const getProgressPercent = () => {
    if (!data.duration) return 0;
    return Math.min(100, Math.max(0, (data.currentTime / data.duration) * 100));
  };

  const marqueeSpeedSeconds = 
    data.marqueeSpeed === 'slow' ? 22 : 
    data.marqueeSpeed === 'fast' ? 8 : 14;

  // Render layouts
  return (
    <div style={{ padding: '10px', background: 'transparent', width: 'fit-content' }}>
      
      {/* 1. CLASSIC CARD LAYOUT */}
      {data.layout === 'card' && (
        <div 
          className="neo-box"
          style={{
            width: '360px',
            backgroundColor: activeTheme.bg,
            color: isDarkPalette ? '#ffffff' : '#000000',
            borderColor: isDarkPalette ? '#ffffff' : '#000000',
            padding: '16px',
            display: 'flex',
            gap: '15px',
            position: 'relative'
          }}
        >
          {/* Cover Art */}
          <div 
            style={{
              width: '100px',
              height: '100px',
              border: `3px solid ${isDarkPalette ? '#ffffff' : '#000000'}`,
              borderRadius: data.coverShape === 'round' ? '50%' : '0',
              overflow: 'hidden',
              flexShrink: 0,
              backgroundColor: '#fff',
              position: 'relative'
            }}
          >
            {data.thumbnail ? (
              <img 
                src={data.thumbnail} 
                alt="" 
                style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
              />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ccc' }}>
                <Music size={32} color="#000" />
              </div>
            )}

            {/* Service Badge on Cover */}
            {data.showServiceIcon && data.mode === 'real' && (
              <div 
                style={{ 
                  position: 'absolute', 
                  bottom: '4px', 
                  right: '4px', 
                  background: '#ef4444', 
                  color: '#fff', 
                  border: '2px solid #000', 
                  borderRadius: '50%',
                  width: '24px', 
                  height: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Youtube size={12} fill="#fff" />
              </div>
            )}
          </div>

          {/* Info Side */}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span 
                className="neo-badge"
                style={{
                  fontSize: '0.6rem',
                  padding: '2px 5px',
                  backgroundColor: data.theme === 'cyan' ? 'var(--neo-yellow)' : 'var(--neo-cyan)',
                  borderColor: isDarkPalette ? '#ffffff' : '#000000',
                  color: '#000000'
                }}
              >
                {data.isPlaying ? 'NOW PLAYING' : 'PAUSED'}
              </span>

              {/* Equalizer Visualizer */}
              {data.showVisualizer && (
                <div className="eq-bar-container" style={{ opacity: data.isPlaying ? 1 : 0.2 }}>
                  <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
                  <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
                  <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
                  <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
                </div>
              )}
            </div>

            {/* Title / Artist scrolling */}
            <div ref={containerRef} style={{ margin: '8px 0', overflow: 'hidden', width: '100%' }}>
              {shouldScroll ? (
                <div className="marquee-container" style={{ width: '100%' }}>
                  <div 
                    className="marquee-content" 
                    style={{ 
                      animationDuration: `${marqueeSpeedSeconds}s`, 
                      fontFamily: 'var(--font-heading)',
                      fontWeight: '800',
                      fontSize: '1.05rem',
                      color: isDarkPalette ? '#ffffff' : '#000000'
                    }}
                  >
                    <span>{data.title} &nbsp;&bull;&nbsp; {data.title} &nbsp;&bull;&nbsp; </span>
                  </div>
                </div>
              ) : (
                <div 
                  ref={titleRef}
                  style={{ 
                    fontFamily: 'var(--font-heading)', 
                    fontWeight: '800', 
                    fontSize: '1.05rem', 
                    whiteSpace: 'nowrap', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis',
                    color: isDarkPalette ? '#ffffff' : '#000000'
                  }}
                >
                  {data.title}
                </div>
              )}

              <div 
                style={{ 
                  fontSize: '0.8rem', 
                  opacity: 0.85, 
                  fontWeight: '600', 
                  whiteSpace: 'nowrap', 
                  overflow: 'hidden', 
                  textOverflow: 'ellipsis',
                  color: isDarkPalette ? '#ffffff' : '#000000',
                  marginTop: '2px'
                }}
              >
                {data.author}
              </div>
            </div>

            {/* Progress Bar */}
            <div>
              <div 
                style={{ 
                  width: '100%', 
                  height: '8px', 
                  backgroundColor: '#ffffff', 
                  border: `2px solid ${isDarkPalette ? '#ffffff' : '#000000'}`,
                  position: 'relative'
                }}
              >
                <div 
                  style={{
                    width: `${getProgressPercent()}%`,
                    height: '100%',
                    backgroundColor: isDarkPalette ? '#a78bfa' : '#000000'
                  }}
                />
              </div>

              {data.showTime && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', fontWeight: '700', marginTop: '4px' }}>
                  <span>{formatTime(data.currentTime)}</span>
                  <span>{formatTime(data.duration)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. COMPACT BAR LAYOUT */}
      {data.layout === 'compact' && (
        <div 
          className="neo-box"
          style={{
            width: '420px',
            backgroundColor: activeTheme.bg,
            color: isDarkPalette ? '#ffffff' : '#000000',
            borderColor: isDarkPalette ? '#ffffff' : '#000000',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          {/* Cover Art */}
          <div 
            style={{
              width: '48px',
              height: '48px',
              border: `2px solid ${isDarkPalette ? '#ffffff' : '#000000'}`,
              borderRadius: data.coverShape === 'round' ? '50%' : '0',
              overflow: 'hidden',
              flexShrink: 0,
              backgroundColor: '#fff',
              position: 'relative'
            }}
          >
            {data.thumbnail ? (
              <img src={data.thumbnail} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ccc' }}>
                <Music size={18} color="#000" />
              </div>
            )}
          </div>

          {/* Info Area */}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
            <div ref={containerRef} style={{ overflow: 'hidden', width: '100%' }}>
              {shouldScroll ? (
                <div className="marquee-container" style={{ width: '100%' }}>
                  <div 
                    className="marquee-content" 
                    style={{ 
                      animationDuration: `${marqueeSpeedSeconds}s`, 
                      fontFamily: 'var(--font-heading)',
                      fontWeight: '800',
                      fontSize: '0.95rem',
                      color: isDarkPalette ? '#ffffff' : '#000000'
                    }}
                  >
                    <span>{data.title} &nbsp;&bull;&nbsp; {data.title} &nbsp;&bull;&nbsp; </span>
                  </div>
                </div>
              ) : (
                <div 
                  ref={titleRef}
                  style={{ 
                    fontFamily: 'var(--font-heading)', 
                    fontWeight: '800', 
                    fontSize: '0.95rem', 
                    whiteSpace: 'nowrap', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis',
                    color: isDarkPalette ? '#ffffff' : '#000000'
                  }}
                >
                  {data.title}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '1px' }}>
              <span style={{ fontSize: '0.75rem', opacity: 0.8, fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '180px' }}>
                {data.author}
              </span>
              {data.showTime && (
                <span style={{ fontSize: '0.7rem', fontWeight: '800', opacity: 0.7 }}>
                  ({formatTime(data.currentTime)} / {formatTime(data.duration)})
                </span>
              )}
            </div>
          </div>

          {/* Equalizer */}
          {data.showVisualizer && (
            <div className="eq-bar-container" style={{ opacity: data.isPlaying ? 1 : 0.2, flexShrink: 0, height: '18px' }}>
              <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ width: '3px', backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
              <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ width: '3px', backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
              <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ width: '3px', backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
              <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ width: '3px', backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
            </div>
          )}

          {/* Service badge */}
          {data.showServiceIcon && data.mode === 'real' && (
            <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0, paddingLeft: '5px' }}>
              <Youtube size={16} color="#ef4444" fill="#ef4444" />
            </div>
          )}

          {/* Solid line progress running along bottom edge */}
          <div 
            style={{ 
              position: 'absolute', 
              bottom: 0, 
              left: 0, 
              right: 0, 
              height: '5px', 
              background: isDarkPalette ? '#333' : '#e2e8f0' 
            }}
          >
            <div 
              style={{ 
                width: `${getProgressPercent()}%`, 
                height: '100%', 
                background: isDarkPalette ? '#a78bfa' : '#000000' 
              }} 
            />
          </div>
        </div>
      )}

      {/* 3. VINYL ROTATOR LAYOUT */}
      {data.layout === 'vinyl' && (
        <div 
          className="neo-box"
          style={{
            width: '380px',
            backgroundColor: activeTheme.bg,
            color: isDarkPalette ? '#ffffff' : '#000000',
            borderColor: isDarkPalette ? '#ffffff' : '#000000',
            padding: '16px',
            display: 'flex',
            gap: '20px',
            alignItems: 'center',
            position: 'relative'
          }}
        >
          {/* Vinyl Container */}
          <div style={{ position: 'relative', width: '100px', height: '100px', flexShrink: 0 }}>
            {/* Grooved Vinyl Disc */}
            <div 
              className={`animate-spin-slow`}
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                border: `3px solid ${isDarkPalette ? '#ffffff' : '#000000'}`,
                background: 'radial-gradient(circle, #333 10%, #111 11%, #111 25%, #222 26%, #222 45%, #111 46%, #111 60%, #333 61%)',
                animationPlayState: data.isPlaying ? 'running' : 'paused',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'inset 0 0 10px rgba(0,0,0,0.8)'
              }}
            >
              {/* Internal Cover Center Art */}
              <div 
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  border: '2px solid #000',
                  overflow: 'hidden',
                  backgroundColor: '#fff'
                }}
              >
                {data.thumbnail ? (
                  <img src={data.thumbnail} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ccc' }}>
                    <Music size={12} color="#000" />
                  </div>
                )}
              </div>
            </div>

            {/* Tiny center hole */}
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: '8px',
              height: '8px',
              backgroundColor: activeTheme.bg,
              border: `1.5px solid ${isDarkPalette ? '#ffffff' : '#000000'}`,
              borderRadius: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 3
            }} />

            {/* Tone Arm SVG overlay */}
            <svg 
              viewBox="0 0 40 60"
              style={{
                position: 'absolute',
                top: '-15px',
                right: '-10px',
                width: '40px',
                height: '60px',
                transformOrigin: '25px 8px',
                transform: data.isPlaying ? 'rotate(18deg)' : 'rotate(-8deg)',
                transition: 'transform 0.8s cubic-bezier(0.25, 0.8, 0.25, 1)',
                zIndex: 4,
                pointerEvents: 'none'
              }}
            >
              {/* Cradle/Base */}
              <circle cx="25" cy="8" r="5" fill="#000000" stroke={isDarkPalette ? '#ffffff' : '#000000'} strokeWidth="1" />
              {/* Main Arm Line */}
              <path d="M 25 8 L 22 28 L 8 48 L 5 46" fill="none" stroke={isDarkPalette ? '#ffffff' : '#000000'} strokeWidth="2.5" />
              {/* Head Shell cartridge */}
              <rect x="2" y="44" width="7" height="10" rx="1" fill="#ef4444" stroke={isDarkPalette ? '#ffffff' : '#000000'} strokeWidth="1.5" transform="rotate(-15, 5, 49)" />
            </svg>
          </div>

          {/* Info Panel */}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
            <span 
              className="neo-badge"
              style={{
                alignSelf: 'flex-start',
                fontSize: '0.6rem',
                padding: '2px 6px',
                backgroundColor: 'var(--neo-green)',
                borderColor: isDarkPalette ? '#ffffff' : '#000000',
                color: '#000000',
                marginBottom: '6px'
              }}
            >
              VINYL PLAYER
            </span>

            {/* Text Marquee */}
            <div ref={containerRef} style={{ overflow: 'hidden', width: '100%' }}>
              {shouldScroll ? (
                <div className="marquee-container" style={{ width: '100%' }}>
                  <div 
                    className="marquee-content" 
                    style={{ 
                      animationDuration: `${marqueeSpeedSeconds}s`, 
                      fontFamily: 'var(--font-heading)',
                      fontWeight: '800',
                      fontSize: '1rem',
                      color: isDarkPalette ? '#ffffff' : '#000000'
                    }}
                  >
                    <span>{data.title} &nbsp;&bull;&nbsp; {data.title} &nbsp;&bull;&nbsp; </span>
                  </div>
                </div>
              ) : (
                <div 
                  ref={titleRef}
                  style={{ 
                    fontFamily: 'var(--font-heading)', 
                    fontWeight: '800', 
                    fontSize: '1rem', 
                    whiteSpace: 'nowrap', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis',
                    color: isDarkPalette ? '#ffffff' : '#000000'
                  }}
                >
                  {data.title}
                </div>
              )}
            </div>

            <div style={{ fontSize: '0.78rem', opacity: 0.85, fontWeight: '600', color: isDarkPalette ? '#ffffff' : '#000000', marginTop: '2px', marginBottom: '8px' }}>
              {data.author}
            </div>

            {/* Progress line */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', fontWeight: '700', marginBottom: '2px' }}>
                <span>{formatTime(data.currentTime)}</span>
                {data.showTime && <span>{formatTime(data.duration)}</span>}
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: '#ffffff', border: `2px solid ${isDarkPalette ? '#ffffff' : '#000000'}` }}>
                <div style={{ width: `${getProgressPercent()}%`, height: '100%', backgroundColor: isDarkPalette ? '#a78bfa' : '#000000' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. RETRO CASSETTE LAYOUT */}
      {data.layout === 'cassette' && (
        <div 
          className="neo-box"
          style={{
            width: '380px',
            height: '240px',
            backgroundColor: isDarkPalette ? '#121212' : '#ffffff',
            borderColor: isDarkPalette ? '#ffffff' : '#000000',
            color: '#000000',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative'
          }}
        >
          {/* Cassette Shape Frame */}
          <div 
            style={{
              width: '100%',
              height: '140px',
              backgroundColor: activeTheme.bg,
              border: `4px solid ${isDarkPalette ? '#ffffff' : '#000000'}`,
              borderRadius: '8px',
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              position: 'relative'
            }}
          >
            {/* Top Tape Title label */}
            <div 
              style={{
                width: '100%',
                backgroundColor: '#ffffff',
                border: '2px solid #000000',
                padding: '4px 8px',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                maxHeight: '52px'
              }}
            >
              <div ref={containerRef} style={{ overflow: 'hidden', width: '100%' }}>
                {shouldScroll ? (
                  <div className="marquee-container" style={{ width: '100%' }}>
                    <div 
                      className="marquee-content" 
                      style={{ 
                        animationDuration: `${marqueeSpeedSeconds}s`, 
                        fontFamily: 'monospace',
                        fontWeight: '800',
                        fontSize: '0.8rem',
                        color: '#000'
                      }}
                    >
                      <span>{data.title} &nbsp;&bull;&nbsp; {data.title} &nbsp;&bull;&nbsp; </span>
                    </div>
                  </div>
                ) : (
                  <div 
                    ref={titleRef}
                    style={{ 
                      fontFamily: 'monospace', 
                      fontWeight: '800', 
                      fontSize: '0.8rem', 
                      whiteSpace: 'nowrap', 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {data.title}
                  </div>
                )}
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.7rem', color: '#555', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Artist: {data.author}
              </div>
            </div>

            {/* Reel Windows in the Center */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '35px', margin: '8px 0' }}>
              
              {/* Left Reel */}
              <div 
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  border: '2px solid #000',
                  backgroundColor: '#ffffff',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `rotate(${data.isPlaying ? (data.currentTime * 30) % 360 : 0}deg)`,
                  transition: data.isPlaying ? 'none' : 'transform 0.5s ease'
                }}
              >
                {/* Reel teeth lines */}
                <div style={{ position: 'absolute', width: '100%', height: '2px', background: '#000' }}></div>
                <div style={{ position: 'absolute', width: '2px', height: '100%', background: '#000' }}></div>
                <div style={{ position: 'absolute', width: '80%', height: '80%', borderRadius: '50%', background: '#ffffff', border: '1px solid #000' }}></div>
                <div style={{ position: 'absolute', width: '8px', height: '8px', borderRadius: '50%', background: '#000' }}></div>
              </div>

              {/* Tape Center Window */}
              <div 
                style={{
                  width: '50px',
                  height: '18px',
                  backgroundColor: 'rgba(0,0,0,0.1)',
                  border: '2px solid #000',
                  borderRadius: '3px',
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {/* Simulated brown magnetic tape roll width changing with time */}
                <div 
                  style={{
                    height: '100%',
                    backgroundColor: '#5c4033',
                    width: `${getProgressPercent()}%`,
                    position: 'absolute',
                    left: 0
                  }}
                />
              </div>

              {/* Right Reel */}
              <div 
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  border: '2px solid #000',
                  backgroundColor: '#ffffff',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `rotate(${data.isPlaying ? (data.currentTime * 30) % 360 : 0}deg)`,
                  transition: data.isPlaying ? 'none' : 'transform 0.5s ease'
                }}
              >
                <div style={{ position: 'absolute', width: '100%', height: '2px', background: '#000' }}></div>
                <div style={{ position: 'absolute', width: '2px', height: '100%', background: '#000' }}></div>
                <div style={{ position: 'absolute', width: '80%', height: '80%', borderRadius: '50%', background: '#ffffff', border: '1px solid #000' }}></div>
                <div style={{ position: 'absolute', width: '8px', height: '8px', borderRadius: '50%', background: '#000' }}></div>
              </div>

            </div>

            {/* Screws and decorative shapes */}
            <div style={{ position: 'absolute', top: '3px', left: '3px', width: '5px', height: '5px', background: '#000', borderRadius: '50%' }}></div>
            <div style={{ position: 'absolute', top: '3px', right: '3px', width: '5px', height: '5px', background: '#000', borderRadius: '50%' }}></div>
            <div style={{ position: 'absolute', bottom: '3px', left: '3px', width: '5px', height: '5px', background: '#000', borderRadius: '50%' }}></div>
            <div style={{ position: 'absolute', bottom: '3px', right: '3px', width: '5px', height: '5px', background: '#000', borderRadius: '50%' }}></div>
          </div>

          {/* Bottom Progress Area */}
          <div style={{ marginTop: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: '800', color: isDarkPalette ? '#fff' : '#000' }}>
                📼 CASSETTE TAPE
              </span>
              {data.showTime && (
                <span style={{ fontSize: '0.7rem', fontWeight: '800', fontFamily: 'monospace', color: isDarkPalette ? '#fff' : '#000' }}>
                  {formatTime(data.currentTime)} / {formatTime(data.duration)}
                </span>
              )}
            </div>

            <div style={{ width: '100%', height: '8px', backgroundColor: '#ffffff', border: '2px solid #000' }}>
              <div style={{ width: `${getProgressPercent()}%`, height: '100%', backgroundColor: '#000' }} />
            </div>

            {/* Mini visualizer in corner */}
            {data.showVisualizer && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                <div className="eq-bar-container" style={{ opacity: data.isPlaying ? 1 : 0.2, height: '12px' }}>
                  <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ width: '2px', backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
                  <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ width: '2px', backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
                  <div className={`eq-bar ${data.isPlaying ? 'eq-bar-active' : ''}`} style={{ width: '2px', backgroundColor: isDarkPalette ? '#ffffff' : '#000000' }}></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
