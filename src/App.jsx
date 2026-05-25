import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard';
import WidgetOverlay from './components/WidgetOverlay';

// Default state settings
const STORAGE_KEY = 'amuse_widget_config';

const DEFAULT_STATE = {
  videoId: 'jfKfPfyJRdk',
  title: 'Lofi Hip Hop Radio 📚 Beats to Relax/Study to',
  author: 'Lofi Girl',
  duration: 36000,
  currentTime: 0,
  isPlaying: false,
  thumbnail: 'https://img.youtube.com/vi/jfKfPfyJRdk/hqdefault.jpg',
  mode: 'real',
  volume: 50,
  isMuted: false,
  
  // Customization
  theme: 'yellow',
  layout: 'card',
  coverShape: 'square',
  showVisualizer: true,
  showTime: true,
  showServiceIcon: true,
  marqueeSpeed: 'normal'
};

export default function App() {
  // Simple Hash Routing
  const [currentRoute, setCurrentRoute] = useState(window.location.hash || '#/');

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentRoute(window.location.hash || '#/');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Initialize state with localStorage values if available
  const [widgetState, setWidgetState] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Merge stored config with defaults to handle updates
        return {
          ...DEFAULT_STATE,
          ...parsed,
          isPlaying: false, // Always start as paused on load for safety
          currentTime: 0    // Reset progress on load
        };
      }
    } catch (e) {
      console.error('Failed to load local config', e);
    }
    return DEFAULT_STATE;
  });

  // Save configurations to localStorage when they change
  useEffect(() => {
    try {
      const configToStore = {
        theme: widgetState.theme,
        layout: widgetState.layout,
        coverShape: widgetState.coverShape,
        showVisualizer: widgetState.showVisualizer,
        showTime: widgetState.showTime,
        showServiceIcon: widgetState.showServiceIcon,
        marqueeSpeed: widgetState.marqueeSpeed,
        mode: widgetState.mode,
        volume: widgetState.volume,
        // Persist last loaded mock track details if in simulated mode
        ...(widgetState.mode === 'simulated' ? {
          title: widgetState.title,
          author: widgetState.author,
          thumbnail: widgetState.thumbnail,
          duration: widgetState.duration
        } : {})
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(configToStore));
    } catch (e) {
      // ignore
    }
  }, [
    widgetState.theme, widgetState.layout, widgetState.coverShape, 
    widgetState.showVisualizer, widgetState.showTime, widgetState.showServiceIcon, 
    widgetState.marqueeSpeed, widgetState.mode, widgetState.volume, 
    widgetState.title, widgetState.author, widgetState.thumbnail, widgetState.duration
  ]);

  const isWidgetRoute = currentRoute.startsWith('#/widget');

  // Render proper route page
  if (isWidgetRoute) {
    return <WidgetOverlay />;
  }

  // Dashboard Page with a subtle preview of the actual widget running underneath
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <main style={{ flex: 1 }}>
        <Dashboard 
          initialWidgetState={widgetState} 
          onWidgetStateChange={setWidgetState} 
        />
      </main>

      {/* Embedded Live Preview Bar at the bottom of the Dashboard page */}
      <footer 
        style={{
          position: 'sticky',
          bottom: 0,
          background: 'var(--neo-white)',
          borderTop: '4px solid var(--neo-black)',
          padding: '15px',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '20px',
          zIndex: 10,
          flexDirection: 'column',
          boxShadow: '0px -5px 15px rgba(0,0,0,0.05)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="neo-badge badge-orange" style={{ transform: 'none', fontSize: '0.7rem' }}>LIVE PREVIEW</span>
          <span style={{ fontSize: '0.85rem', fontWeight: '700' }}>Inilah tampilan widget Anda saat ini:</span>
        </div>
        
        {/* We render a duplicate WidgetOverlay component but force its state to follow the dashboard directly */}
        <div style={{ border: '2px dashed #999', padding: '5px', background: 'rgba(0,0,0,0.02)' }}>
          <WidgetOverlay />
        </div>
      </footer>
    </div>
  );
}
