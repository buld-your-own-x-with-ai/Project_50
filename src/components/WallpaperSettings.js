import React, { useState, useEffect } from 'react';
import '../styles/WallpaperSettings.css';

const WallpaperSettings = ({ onClose }) => {
  const [settings, setSettings] = useState({
    enabled: false,
    clickThrough: false,
    showInTaskbar: false,
    autoStart: false
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Load current settings when component mounts
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Request settings from main process via IPC
      if (window.electronAPI && window.electronAPI.getWallpaperSettings) {
        const currentSettings = await window.electronAPI.getWallpaperSettings();
        setSettings(currentSettings);
      } else {
        // Fallback for development or if IPC is not available
        console.warn('Electron IPC not available, using default settings');
        setSettings({
          enabled: false,
          clickThrough: false,
          showInTaskbar: false,
          autoStart: false
        });
      }
    } catch (err) {
      console.error('Failed to load wallpaper settings:', err);
      setError('Failed to load settings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSettingChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);

      // Send settings to main process via IPC
      if (window.electronAPI && window.electronAPI.updateWallpaperSettings) {
        const result = await window.electronAPI.updateWallpaperSettings(settings);
        if (!result.success) {
          throw new Error(result.error || 'Failed to save settings');
        }
      } else {
        // Fallback for development
        console.log('Would save settings:', settings);
      }

      onClose();
    } catch (err) {
      console.error('Failed to save wallpaper settings:', err);
      setError('Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setSettings({
      enabled: false,
      clickThrough: false,
      showInTaskbar: false,
      autoStart: false
    });
    setError(null);
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (loading) {
    return (
      <div className="wallpaper-settings-backdrop" onClick={handleBackdropClick}>
        <div className="wallpaper-settings-modal">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading settings...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wallpaper-settings-backdrop" onClick={handleBackdropClick}>
      <div className="wallpaper-settings-modal">
        <div className="wallpaper-settings-header">
          <h3 className="wallpaper-settings-title">Wallpaper Mode Settings</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="wallpaper-settings-content">
          {error && (
            <div className="error-message">
              <span className="error-icon">⚠️</span>
              {error}
            </div>
          )}

          <div className="settings-section">
            <div className="setting-item">
              <div className="setting-info">
                <label className="setting-label">Enable Wallpaper Mode</label>
                <p className="setting-description">
                  Position the application behind all other windows like a desktop wallpaper
                </p>
              </div>
              <div className="setting-control">
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={settings.enabled}
                    onChange={(e) => handleSettingChange('enabled', e.target.checked)}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
            </div>

            <div className={`setting-item ${!settings.enabled ? 'disabled' : ''}`}>
              <div className="setting-info">
                <label className="setting-label">Click Through Mode</label>
                <p className="setting-description">
                  Allow clicks to pass through to desktop shortcuts when enabled
                </p>
              </div>
              <div className="setting-control">
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={settings.clickThrough}
                    onChange={(e) => handleSettingChange('clickThrough', e.target.checked)}
                    disabled={!settings.enabled}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
            </div>

            <div className={`setting-item ${!settings.enabled ? 'disabled' : ''}`}>
              <div className="setting-info">
                <label className="setting-label">Show in Taskbar</label>
                <p className="setting-description">
                  Display the application icon in the taskbar/dock
                </p>
              </div>
              <div className="setting-control">
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={settings.showInTaskbar}
                    onChange={(e) => handleSettingChange('showInTaskbar', e.target.checked)}
                    disabled={!settings.enabled}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
            </div>

            <div className="setting-item">
              <div className="setting-info">
                <label className="setting-label">Auto Start Wallpaper Mode</label>
                <p className="setting-description">
                  Automatically enable wallpaper mode when the application starts
                </p>
              </div>
              <div className="setting-control">
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={settings.autoStart}
                    onChange={(e) => handleSettingChange('autoStart', e.target.checked)}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
            </div>
          </div>

          <div className="platform-info">
            <h4 className="platform-title">Platform Information</h4>
            <p className="platform-description">
              Wallpaper mode behavior may vary depending on your operating system and desktop environment.
              Some features may not be available on all platforms.
            </p>
          </div>
        </div>

        <div className="wallpaper-settings-actions">
          <button 
            className="reset-btn" 
            onClick={handleReset}
            disabled={saving}
          >
            Reset to Defaults
          </button>
          <div className="action-buttons">
            <button 
              className="cancel-btn" 
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button 
              className="save-btn" 
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WallpaperSettings;