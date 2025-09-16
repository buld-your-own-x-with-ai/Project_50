const ConfigurationManager = require('../../src/config/ConfigurationManager');

describe('ConfigurationManager', () => {
  let configManager;
  
  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Reset fs mock implementations
    mockFs.existsSync.mockReturnValue(false);
    mockFs.readFileSync.mockReturnValue('{}');
    mockFs.writeFileSync.mockImplementation(() => {});
    mockFs.mkdirSync.mockImplementation(() => {});
    
    configManager = new ConfigurationManager();
  });

  describe('constructor', () => {
    it('should initialize with correct config path', () => {
      expect(configManager.configPath).toBe('/mock/user/data/wallpaper-config.json');
    });

    it('should set config to null initially', () => {
      expect(configManager.config).toBeNull();
    });

    it('should have default configuration', () => {
      const defaultConfig = configManager.getDefaultConfiguration();
      expect(defaultConfig).toHaveProperty('enabled', false);
      expect(defaultConfig).toHaveProperty('clickThrough', false);
      expect(defaultConfig).toHaveProperty('showInTaskbar', false);
      expect(defaultConfig).toHaveProperty('autoStart', false);
      expect(defaultConfig).toHaveProperty('platform');
    });
  });

  describe('getDefaultConfiguration', () => {
    it('should return valid default configuration structure', () => {
      const defaultConfig = configManager.getDefaultConfiguration();
      
      expect(defaultConfig).toEqual({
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
      });
    });
  });

  describe('loadConfig', () => {
    it('should create default config when file does not exist', async () => {
      mockFs.existsSync.mockReturnValue(false);
      
      const config = await configManager.loadConfig();
      
      expect(config).toEqual(configManager.getDefaultConfiguration());
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        '/mock/user/data/wallpaper-config.json',
        expect.any(String),
        'utf8'
      );
    });

    it('should load existing config file', async () => {
      const existingConfig = {
        enabled: true,
        clickThrough: true,
        showInTaskbar: false,
        autoStart: true,
        platform: {
          windows: { level: -2, skipTaskbar: false }
        }
      };
      
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue(JSON.stringify(existingConfig));
      
      const config = await configManager.loadConfig();
      
      expect(config.enabled).toBe(true);
      expect(config.clickThrough).toBe(true);
      expect(config.autoStart).toBe(true);
      expect(config.platform.windows.level).toBe(-2);
    });

    it('should handle corrupted config file gracefully', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('invalid json');
      
      const config = await configManager.loadConfig();
      
      expect(config).toEqual(configManager.getDefaultConfiguration());
    });

    it('should handle file read errors gracefully', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockImplementation(() => {
        throw new Error('File read error');
      });
      
      const config = await configManager.loadConfig();
      
      expect(config).toEqual(configManager.getDefaultConfiguration());
    });
  });

  describe('saveConfig', () => {
    beforeEach(async () => {
      await configManager.loadConfig();
    });

    it('should save configuration to file', async () => {
      const result = await configManager.saveConfig();
      
      expect(result).toBe(true);
      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        '/mock/user/data/wallpaper-config.json',
        expect.any(String),
        'utf8'
      );
    });

    it('should create directory if it does not exist', async () => {
      mockFs.existsSync.mockReturnValue(false);
      
      await configManager.saveConfig();
      
      expect(mockFs.mkdirSync).toHaveBeenCalledWith(
        '/mock/user/data',
        { recursive: true }
      );
    });

    it('should handle save errors gracefully', async () => {
      mockFs.writeFileSync.mockImplementation(() => {
        throw new Error('Write error');
      });
      
      const result = await configManager.saveConfig();
      
      expect(result).toBe(false);
    });

    it('should return false when no config to save', async () => {
      configManager.config = null;
      
      const result = await configManager.saveConfig();
      
      expect(result).toBe(false);
    });
  });

  describe('validateAndMergeConfig', () => {
    it('should return default config for null input', () => {
      const result = configManager.validateAndMergeConfig(null);
      expect(result).toEqual(configManager.getDefaultConfiguration());
    });

    it('should return default config for invalid input', () => {
      const result = configManager.validateAndMergeConfig('invalid');
      expect(result).toEqual(configManager.getDefaultConfiguration());
    });

    it('should merge valid properties with defaults', () => {
      const input = {
        enabled: true,
        invalidProperty: 'should be ignored',
        platform: {
          windows: {
            level: -5,
            invalidProp: 'ignored'
          }
        }
      };
      
      const result = configManager.validateAndMergeConfig(input);
      
      expect(result.enabled).toBe(true);
      expect(result.clickThrough).toBe(false); // default
      expect(result.platform.windows.level).toBe(-5);
      expect(result.platform.windows.skipTaskbar).toBe(true); // default
      expect(result).not.toHaveProperty('invalidProperty');
    });

    it('should validate boolean properties correctly', () => {
      const input = {
        enabled: 'true', // string instead of boolean
        clickThrough: 1, // number instead of boolean
        showInTaskbar: false,
        autoStart: true
      };
      
      const result = configManager.validateAndMergeConfig(input);
      
      expect(result.enabled).toBe(false); // default because invalid type
      expect(result.clickThrough).toBe(false); // default because invalid type
      expect(result.showInTaskbar).toBe(false); // valid
      expect(result.autoStart).toBe(true); // valid
    });

    it('should validate platform-specific settings', () => {
      const input = {
        platform: {
          windows: {
            level: 'invalid', // should be number
            skipTaskbar: true
          },
          macos: {
            level: -3,
            visibleOnAllWorkspaces: 'invalid' // should be boolean
          },
          linux: {
            windowType: 'desktop',
            layer: 123 // should be string
          }
        }
      };
      
      const result = configManager.validateAndMergeConfig(input);
      
      expect(result.platform.windows.level).toBe(-1); // default
      expect(result.platform.windows.skipTaskbar).toBe(true); // valid
      expect(result.platform.macos.level).toBe(-3); // valid
      expect(result.platform.macos.visibleOnAllWorkspaces).toBe(true); // default
      expect(result.platform.linux.windowType).toBe('desktop'); // valid
      expect(result.platform.linux.layer).toBe('background'); // default
    });
  });

  describe('isWallpaperModeEnabled', () => {
    it('should return false when config is null', () => {
      expect(configManager.isWallpaperModeEnabled()).toBe(false);
    });

    it('should return config enabled value when config exists', async () => {
      await configManager.loadConfig();
      configManager.config.enabled = true;
      
      expect(configManager.isWallpaperModeEnabled()).toBe(true);
    });
  });

  describe('getWindowSettings', () => {
    beforeEach(() => {
      // Mock process.platform
      Object.defineProperty(process, 'platform', {
        value: 'win32',
        writable: true
      });
    });

    it('should return default platform settings when config is null', () => {
      const settings = configManager.getWindowSettings();
      expect(settings).toEqual({
        level: -1,
        skipTaskbar: true
      });
    });

    it('should return platform-specific settings from config', async () => {
      await configManager.loadConfig();
      configManager.config.platform.windows = {
        level: -5,
        skipTaskbar: false
      };
      
      const settings = configManager.getWindowSettings();
      expect(settings).toEqual({
        level: -5,
        skipTaskbar: false
      });
    });

    it('should return default when platform not found in config', async () => {
      await configManager.loadConfig();
      // Simulate a platform that doesn't exist in config
      configManager.config.platform = {};
      
      const settings = configManager.getWindowSettings();
      expect(settings).toEqual({
        level: -1,
        skipTaskbar: true
      });
    });
  });

  describe('updateSettings', () => {
    it('should load config if not already loaded', async () => {
      const newSettings = { enabled: true };
      
      const result = await configManager.updateSettings(newSettings);
      
      expect(result).toBe(true);
      expect(configManager.config.enabled).toBe(true);
    });

    it('should merge new settings with existing config', async () => {
      await configManager.loadConfig();
      configManager.config.enabled = false;
      configManager.config.clickThrough = false;
      
      const newSettings = { enabled: true };
      const result = await configManager.updateSettings(newSettings);
      
      expect(result).toBe(true);
      expect(configManager.config.enabled).toBe(true);
      expect(configManager.config.clickThrough).toBe(false); // unchanged
    });

    it('should handle update errors gracefully', async () => {
      mockFs.writeFileSync.mockImplementation(() => {
        throw new Error('Write error');
      });
      
      const result = await configManager.updateSettings({ enabled: true });
      
      expect(result).toBe(false);
    });
  });

  describe('resetToDefaults', () => {
    it('should reset config to default values', async () => {
      await configManager.loadConfig();
      configManager.config.enabled = true;
      
      const result = await configManager.resetToDefaults();
      
      expect(result).toBe(true);
      expect(configManager.config).toEqual(configManager.getDefaultConfiguration());
    });

    it('should handle reset errors gracefully', async () => {
      mockFs.writeFileSync.mockImplementation(() => {
        throw new Error('Write error');
      });
      
      const result = await configManager.resetToDefaults();
      
      expect(result).toBe(false);
    });
  });

  describe('getCurrentConfig', () => {
    it('should return copy of current config', async () => {
      await configManager.loadConfig();
      configManager.config.enabled = true;
      
      const config = configManager.getCurrentConfig();
      
      expect(config.enabled).toBe(true);
      expect(config).not.toBe(configManager.config); // should be a copy
    });

    it('should return default config when config is null', () => {
      const config = configManager.getCurrentConfig();
      
      expect(config).toEqual(configManager.getDefaultConfiguration());
    });
  });

  describe('validateConfigFile', () => {
    it('should return false when file does not exist', () => {
      mockFs.existsSync.mockReturnValue(false);
      
      const result = configManager.validateConfigFile();
      
      expect(result).toBe(false);
    });

    it('should return true for valid JSON file', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('{"enabled": true}');
      
      const result = configManager.validateConfigFile();
      
      expect(result).toBe(true);
    });

    it('should return false for invalid JSON file', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('invalid json');
      
      const result = configManager.validateConfigFile();
      
      expect(result).toBe(false);
    });

    it('should return false when file read fails', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockImplementation(() => {
        throw new Error('Read error');
      });
      
      const result = configManager.validateConfigFile();
      
      expect(result).toBe(false);
    });
  });

  describe('Enhanced Configuration Management', () => {
    describe('getConfig', () => {
      it('should return default config when config is null', () => {
        const config = configManager.getConfig();
        expect(config).toEqual(configManager.getDefaultConfiguration());
      });

      it('should return copy of current config', async () => {
        await configManager.loadConfig();
        configManager.config.enabled = true;
        
        const config = configManager.getConfig();
        expect(config.enabled).toBe(true);
        expect(config).not.toBe(configManager.config);
      });
    });

    describe('updateConfig', () => {
      it('should validate and update configuration', async () => {
        const newConfig = {
          enabled: true,
          clickThrough: false
        };
        
        const result = await configManager.updateConfig(newConfig);
        
        expect(result).toBe(true);
        expect(configManager.config.enabled).toBe(true);
        expect(configManager.config.clickThrough).toBe(false);
      });

      it('should reject invalid configuration', async () => {
        const invalidConfig = {
          enabled: 'not a boolean'
        };
        
        const result = await configManager.updateConfig(invalidConfig);
        
        expect(result).toBe(false);
      });

      it('should handle save failures', async () => {
        mockFs.writeFileSync.mockImplementation(() => {
          throw new Error('Save failed');
        });
        
        const result = await configManager.updateConfig({ enabled: true });
        
        expect(result).toBe(false);
      });
    });

    describe('validateConfiguration', () => {
      it('should validate all boolean properties', () => {
        const config = {
          enabled: true,
          clickThrough: false,
          showInTaskbar: true,
          autoStart: false
        };
        
        const result = configManager.validateConfiguration(config);
        
        expect(result.isValid).toBe(true);
        expect(result.errors).toHaveLength(0);
        expect(result.validatedConfig).toEqual(config);
      });

      it('should reject invalid boolean properties', () => {
        const config = {
          enabled: 'true',
          clickThrough: 1,
          showInTaskbar: null,
          autoStart: undefined
        };
        
        const result = configManager.validateConfiguration(config);
        
        expect(result.isValid).toBe(false);
        expect(result.errors).toContain('enabled must be a boolean');
        expect(result.errors).toContain('clickThrough must be a boolean');
        expect(result.errors).toContain('showInTaskbar must be a boolean');
        expect(result.errors).toContain('autoStart must be a boolean');
      });

      it('should handle partial configuration', () => {
        const config = {
          enabled: true
        };
        
        const result = configManager.validateConfiguration(config);
        
        expect(result.isValid).toBe(true);
        expect(result.validatedConfig.enabled).toBe(true);
        expect(result.validatedConfig).not.toHaveProperty('clickThrough');
      });
    });

    describe('migrateConfiguration', () => {
      it('should return default config for null input', () => {
        const result = configManager.migrateConfiguration(null);
        expect(result).toEqual(expect.objectContaining(configManager.getDefaultConfiguration()));
        expect(result.version).toBe('1.0.0');
      });

      it('should migrate from version 0.0.0', () => {
        const oldConfig = {
          wallpaperMode: true,
          passThrough: false,
          version: '0.0.0'
        };
        
        const result = configManager.migrateConfiguration(oldConfig);
        
        expect(result.enabled).toBe(true);
        expect(result.clickThrough).toBe(false);
        expect(result.version).toBe('1.0.0');
        expect(result).not.toHaveProperty('wallpaperMode');
        expect(result).not.toHaveProperty('passThrough');
      });

      it('should add version to unversioned config', () => {
        const config = {
          enabled: true
        };
        
        const result = configManager.migrateConfiguration(config);
        
        expect(result.version).toBe('1.0.0');
        expect(result.enabled).toBe(true);
      });
    });

    describe('createBackup', () => {
      it('should create backup file', async () => {
        await configManager.loadConfig();
        
        const result = await configManager.createBackup();
        
        expect(result).toBe(true);
        expect(mockFs.writeFileSync).toHaveBeenCalledWith(
          expect.stringMatching(/wallpaper-config\.json\.backup\./),
          expect.any(String),
          'utf8'
        );
      });

      it('should return false when no config to backup', async () => {
        configManager.config = null;
        
        const result = await configManager.createBackup();
        
        expect(result).toBe(false);
      });

      it('should handle backup errors', async () => {
        await configManager.loadConfig();
        mockFs.writeFileSync.mockImplementation((path) => {
          if (path.includes('.backup.')) {
            throw new Error('Backup failed');
          }
        });
        
        const result = await configManager.createBackup();
        
        expect(result).toBe(false);
      });
    });

    describe('restoreFromBackup', () => {
      it('should restore valid backup', async () => {
        const backupConfig = {
          enabled: true,
          clickThrough: false,
          showInTaskbar: true,
          autoStart: false
        };
        
        mockFs.existsSync.mockReturnValue(true);
        mockFs.readFileSync.mockReturnValue(JSON.stringify(backupConfig));
        
        const result = await configManager.restoreFromBackup('/path/to/backup');
        
        expect(result).toBe(true);
        expect(configManager.config.enabled).toBe(true);
      });

      it('should reject invalid backup', async () => {
        const invalidBackup = {
          enabled: 'not a boolean'
        };
        
        mockFs.existsSync.mockReturnValue(true);
        mockFs.readFileSync.mockReturnValue(JSON.stringify(invalidBackup));
        
        const result = await configManager.restoreFromBackup('/path/to/backup');
        
        expect(result).toBe(false);
      });

      it('should handle missing backup file', async () => {
        mockFs.existsSync.mockReturnValue(false);
        
        const result = await configManager.restoreFromBackup('/path/to/backup');
        
        expect(result).toBe(false);
      });
    });

    describe('getConfigPath', () => {
      it('should return configuration file path', () => {
        const path = configManager.getConfigPath();
        expect(path).toBe('/mock/user/data/wallpaper-config.json');
      });
    });

    describe('configFileExists', () => {
      it('should return true when file exists', () => {
        mockFs.existsSync.mockReturnValue(true);
        
        const exists = configManager.configFileExists();
        
        expect(exists).toBe(true);
      });

      it('should return false when file does not exist', () => {
        mockFs.existsSync.mockReturnValue(false);
        
        const exists = configManager.configFileExists();
        
        expect(exists).toBe(false);
      });
    });

    describe('cleanup', () => {
      it('should reset config to null', async () => {
        await configManager.loadConfig();
        expect(configManager.config).not.toBeNull();
        
        configManager.cleanup();
        
        expect(configManager.config).toBeNull();
      });
    });
  });
});