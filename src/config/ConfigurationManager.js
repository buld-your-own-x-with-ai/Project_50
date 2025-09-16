const fs = require('fs');
const path = require('path');
const { app } = require('electron');

/**
 * ConfigurationManager handles wallpaper mode settings and preferences
 * Provides methods for loading, saving, and validating configuration
 */
class ConfigurationManager {
  constructor() {
    this.configPath = path.join(app.getPath('userData'), 'wallpaper-config.json');
    this.config = null;
    this.defaultConfig = this.getDefaultConfiguration();
  }

  /**
   * Get the default configuration schema with platform-specific options
   * @returns {Object} Default configuration object
   */
  getDefaultConfiguration() {
    return {
      enabled: false,
      clickThrough: false,
      showInTaskbar: false,
      autoStart: false,
      version: '1.0.0',
      platform: {
        windows: {
          level: -1,
          skipTaskbar: true
        },
        macos: {
          level: -1,
          visibleOnAllWorkspaces: true
        },
        linux: {
          windowType: 'desktop',
          layer: 'background'
        }
      }
    };
  }

  /**
   * Load configuration from file or create default if not exists
   * @returns {Promise<Object>} Configuration object
   */
  async loadConfig() {
    try {
      if (fs.existsSync(this.configPath)) {
        const configData = fs.readFileSync(this.configPath, 'utf8');
        const parsedConfig = JSON.parse(configData);
        
        // Migrate configuration if needed
        const migratedConfig = this.migrateConfiguration(parsedConfig);
        
        // Validate and merge with defaults
        this.config = this.validateAndMergeConfig(migratedConfig);
        
        // Save migrated configuration if it was changed
        if (JSON.stringify(parsedConfig) !== JSON.stringify(migratedConfig)) {
          await this.saveConfig();
        }
      } else {
        // Create default config file
        this.config = { ...this.defaultConfig };
        await this.saveConfig();
      }
      
      return this.config;
    } catch (error) {
      console.error('Error loading configuration:', error);
      // Fallback to default configuration
      this.config = { ...this.defaultConfig };
      return this.config;
    }
  }

  /**
   * Save current configuration to file
   * @returns {Promise<boolean>} Success status
   */
  async saveConfig() {
    try {
      if (!this.config) {
        throw new Error('No configuration to save');
      }

      // Ensure directory exists
      const configDir = path.dirname(this.configPath);
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }

      // Write configuration to file
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf8');
      return true;
    } catch (error) {
      console.error('Error saving configuration:', error);
      return false;
    }
  }

  /**
   * Validate configuration object and merge with defaults
   * @param {Object} config - Configuration to validate
   * @returns {Object} Validated and merged configuration
   */
  validateAndMergeConfig(config) {
    if (!config || typeof config !== 'object') {
      return { ...this.defaultConfig };
    }

    const validatedConfig = { ...this.defaultConfig };

    // Validate top-level properties
    if (typeof config.enabled === 'boolean') {
      validatedConfig.enabled = config.enabled;
    }
    if (typeof config.clickThrough === 'boolean') {
      validatedConfig.clickThrough = config.clickThrough;
    }
    if (typeof config.showInTaskbar === 'boolean') {
      validatedConfig.showInTaskbar = config.showInTaskbar;
    }
    if (typeof config.autoStart === 'boolean') {
      validatedConfig.autoStart = config.autoStart;
    }

    // Validate platform-specific settings
    if (config.platform && typeof config.platform === 'object') {
      // Windows platform settings
      if (config.platform.windows && typeof config.platform.windows === 'object') {
        if (typeof config.platform.windows.level === 'number') {
          validatedConfig.platform.windows.level = config.platform.windows.level;
        }
        if (typeof config.platform.windows.skipTaskbar === 'boolean') {
          validatedConfig.platform.windows.skipTaskbar = config.platform.windows.skipTaskbar;
        }
      }

      // macOS platform settings
      if (config.platform.macos && typeof config.platform.macos === 'object') {
        if (typeof config.platform.macos.level === 'number') {
          validatedConfig.platform.macos.level = config.platform.macos.level;
        }
        if (typeof config.platform.macos.visibleOnAllWorkspaces === 'boolean') {
          validatedConfig.platform.macos.visibleOnAllWorkspaces = config.platform.macos.visibleOnAllWorkspaces;
        }
      }

      // Linux platform settings
      if (config.platform.linux && typeof config.platform.linux === 'object') {
        if (typeof config.platform.linux.windowType === 'string') {
          validatedConfig.platform.linux.windowType = config.platform.linux.windowType;
        }
        if (typeof config.platform.linux.layer === 'string') {
          validatedConfig.platform.linux.layer = config.platform.linux.layer;
        }
      }
    }

    return validatedConfig;
  }  /**

   * Check if wallpaper mode is enabled
   * @returns {boolean} Wallpaper mode status
   */
  isWallpaperModeEnabled() {
    return this.config ? this.config.enabled : false;
  }

  /**
   * Get current window settings based on platform
   * @returns {Object} Platform-specific window settings
   */
  getWindowSettings() {
    // Map process.platform to our config platform names
    const platformMap = {
      'win32': 'windows',
      'darwin': 'macos',
      'linux': 'linux'
    };
    
    const configPlatform = platformMap[process.platform] || process.platform;
    
    if (!this.config) {
      return this.defaultConfig.platform[configPlatform] || {};
    }

    const platformConfig = this.config.platform[configPlatform];
    if (!platformConfig) {
      return this.defaultConfig.platform[configPlatform] || {};
    }

    return platformConfig;
  }

  /**
   * Update configuration settings
   * @param {Object} newSettings - New settings to merge
   * @returns {Promise<boolean>} Success status
   */
  async updateSettings(newSettings) {
    try {
      if (!this.config) {
        await this.loadConfig();
      }

      // Validate new settings before merging
      const validatedSettings = this.validateAndMergeConfig({
        ...this.config,
        ...newSettings
      });

      this.config = validatedSettings;
      return await this.saveConfig();
    } catch (error) {
      console.error('Error updating settings:', error);
      return false;
    }
  }

  /**
   * Reset configuration to defaults
   * @returns {Promise<boolean>} Success status
   */
  async resetToDefaults() {
    try {
      this.config = { ...this.defaultConfig };
      return await this.saveConfig();
    } catch (error) {
      console.error('Error resetting configuration:', error);
      return false;
    }
  }

  /**
   * Get current configuration
   * @returns {Object} Current configuration object
   */
  getCurrentConfig() {
    return this.config ? { ...this.config } : { ...this.defaultConfig };
  }

  /**
   * Validate configuration file integrity
   * @returns {boolean} Configuration validity status
   */
  validateConfigFile() {
    try {
      if (!fs.existsSync(this.configPath)) {
        return false;
      }

      const configData = fs.readFileSync(this.configPath, 'utf8');
      const parsedConfig = JSON.parse(configData);
      
      // Basic structure validation
      return typeof parsedConfig === 'object' && parsedConfig !== null;
    } catch (error) {
      console.error('Configuration file validation failed:', error);
      return false;
    }
  }

  /**
   * Get configuration with proper validation
   * @returns {Object} Validated configuration object
   */
  getConfig() {
    if (!this.config) {
      return { ...this.defaultConfig };
    }
    return { ...this.config };
  }

  /**
   * Update configuration with enhanced validation
   * @param {Object} newConfig - New configuration object
   * @returns {Promise<boolean>} Success status
   */
  async updateConfig(newConfig) {
    try {
      if (!this.config) {
        await this.loadConfig();
      }

      // Validate the new configuration
      const validationResult = this.validateConfiguration(newConfig);
      if (!validationResult.isValid) {
        throw new Error(`Configuration validation failed: ${validationResult.errors.join(', ')}`);
      }

      // Merge with existing configuration
      const mergedConfig = {
        ...this.config,
        ...validationResult.validatedConfig
      };

      // Apply the validated configuration
      this.config = mergedConfig;
      
      // Save to file
      const saveResult = await this.saveConfig();
      if (!saveResult) {
        throw new Error('Failed to save configuration to file');
      }

      return true;
    } catch (error) {
      console.error('Error updating configuration:', error);
      return false;
    }
  }

  /**
   * Comprehensive configuration validation
   * @param {Object} config - Configuration to validate
   * @returns {Object} Validation result with isValid flag and errors
   */
  validateConfiguration(config) {
    const errors = [];
    const validatedConfig = {};

    // Validate enabled setting
    if (config.hasOwnProperty('enabled')) {
      if (typeof config.enabled === 'boolean') {
        validatedConfig.enabled = config.enabled;
      } else {
        errors.push('enabled must be a boolean');
      }
    }

    // Validate clickThrough setting
    if (config.hasOwnProperty('clickThrough')) {
      if (typeof config.clickThrough === 'boolean') {
        validatedConfig.clickThrough = config.clickThrough;
      } else {
        errors.push('clickThrough must be a boolean');
      }
    }

    // Validate showInTaskbar setting
    if (config.hasOwnProperty('showInTaskbar')) {
      if (typeof config.showInTaskbar === 'boolean') {
        validatedConfig.showInTaskbar = config.showInTaskbar;
      } else {
        errors.push('showInTaskbar must be a boolean');
      }
    }

    // Validate autoStart setting
    if (config.hasOwnProperty('autoStart')) {
      if (typeof config.autoStart === 'boolean') {
        validatedConfig.autoStart = config.autoStart;
      } else {
        errors.push('autoStart must be a boolean');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      validatedConfig
    };
  }

  /**
   * Migrate configuration from older versions
   * @param {Object} config - Configuration to migrate
   * @returns {Object} Migrated configuration
   */
  migrateConfiguration(config) {
    if (!config || typeof config !== 'object') {
      return { ...this.defaultConfig };
    }

    // Add version tracking for future migrations
    const currentVersion = '1.0.0';
    const configVersion = config.version || '0.0.0';

    let migratedConfig = { ...config };

    // Migration from version 0.0.0 to 1.0.0
    if (configVersion === '0.0.0') {
      // Add any missing default properties
      migratedConfig = {
        ...this.defaultConfig,
        ...migratedConfig,
        version: currentVersion
      };

      // Migrate old property names if they exist
      if (config.wallpaperMode !== undefined) {
        migratedConfig.enabled = config.wallpaperMode;
        delete migratedConfig.wallpaperMode;
      }

      if (config.passThrough !== undefined) {
        migratedConfig.clickThrough = config.passThrough;
        delete migratedConfig.passThrough;
      }
    }

    // Ensure version is set
    migratedConfig.version = currentVersion;

    return migratedConfig;
  }

  /**
   * Create backup of current configuration
   * @returns {Promise<boolean>} Success status
   */
  async createBackup() {
    try {
      if (!this.config) {
        return false;
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = `${this.configPath}.backup.${timestamp}`;
      
      fs.writeFileSync(backupPath, JSON.stringify(this.config, null, 2), 'utf8');
      
      // Keep only the last 5 backups
      await this.cleanupOldBackups();
      
      return true;
    } catch (error) {
      console.error('Error creating configuration backup:', error);
      return false;
    }
  }

  /**
   * Clean up old backup files, keeping only the most recent ones
   * @private
   */
  async cleanupOldBackups() {
    try {
      const configDir = path.dirname(this.configPath);
      const configFileName = path.basename(this.configPath);
      
      const files = fs.readdirSync(configDir);
      const backupFiles = files
        .filter(file => file.startsWith(`${configFileName}.backup.`))
        .map(file => ({
          name: file,
          path: path.join(configDir, file),
          stat: fs.statSync(path.join(configDir, file))
        }))
        .sort((a, b) => b.stat.mtime - a.stat.mtime);

      // Keep only the 5 most recent backups
      const filesToDelete = backupFiles.slice(5);
      
      for (const file of filesToDelete) {
        fs.unlinkSync(file.path);
      }
    } catch (error) {
      console.error('Error cleaning up old backups:', error);
    }
  }

  /**
   * Restore configuration from backup
   * @param {string} backupPath - Path to backup file
   * @returns {Promise<boolean>} Success status
   */
  async restoreFromBackup(backupPath) {
    try {
      if (!fs.existsSync(backupPath)) {
        throw new Error('Backup file does not exist');
      }

      const backupData = fs.readFileSync(backupPath, 'utf8');
      const backupConfig = JSON.parse(backupData);
      
      // Validate the backup configuration
      const validationResult = this.validateConfiguration(backupConfig);
      if (!validationResult.isValid) {
        throw new Error(`Backup configuration is invalid: ${validationResult.errors.join(', ')}`);
      }

      // Create backup of current config before restoring
      await this.createBackup();
      
      // Apply the backup configuration
      this.config = this.validateAndMergeConfig(backupConfig);
      
      return await this.saveConfig();
    } catch (error) {
      console.error('Error restoring from backup:', error);
      return false;
    }
  }

  /**
   * Get configuration file path
   * @returns {string} Configuration file path
   */
  getConfigPath() {
    return this.configPath;
  }

  /**
   * Check if configuration file exists
   * @returns {boolean} File existence status
   */
  configFileExists() {
    return fs.existsSync(this.configPath);
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    this.config = null;
  }
}

module.exports = ConfigurationManager;