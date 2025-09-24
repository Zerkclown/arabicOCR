import type { AppConfig, OCRConfig, DisplayConfig, ProcessingConfig, LibraryConfig } from '../types';
import { databaseService } from './databaseFactory';

export class ConfigService {
  private config: AppConfig | null = null;

  async initialize(): Promise<void> {
    await this.loadConfig();
  }

  async loadConfig(): Promise<AppConfig> {
    try {
      const [ocrConfig, displayConfig, processingConfig, libraryConfig] = await Promise.all([
        databaseService.getConfig('ocr_config'),
        databaseService.getConfig('display_config'),
        databaseService.getConfig('processing_config'),
        databaseService.getConfig('library_config'),
      ]);

      this.config = {
        ocr: ocrConfig || this.getDefaultOCRConfig(),
        display: displayConfig || this.getDefaultDisplayConfig(),
        processing: processingConfig || this.getDefaultProcessingConfig(),
        library: libraryConfig || this.getDefaultLibraryConfig(),
      };

      return this.config;
    } catch (error) {
      console.error('Failed to load config:', error);
      return this.getDefaultConfig();
    }
  }

  async saveConfig(config: Partial<AppConfig>): Promise<void> {
    try {
      if (config.ocr) {
        await databaseService.setConfig('ocr_config', config.ocr);
      }
      if (config.display) {
        await databaseService.setConfig('display_config', config.display);
      }
      if (config.processing) {
        await databaseService.setConfig('processing_config', config.processing);
      }
      if (config.library) {
        await databaseService.setConfig('library_config', config.library);
      }

      // Update local config
      this.config = { ...this.config!, ...config };
    } catch (error) {
      console.error('Failed to save config:', error);
      throw error;
    }
  }

  getConfig(): AppConfig {
    return this.config || this.getDefaultConfig();
  }

  getOCRConfig(): OCRConfig {
    return this.config?.ocr || this.getDefaultOCRConfig();
  }

  getDisplayConfig(): DisplayConfig {
    return this.config?.display || this.getDefaultDisplayConfig();
  }

  getProcessingConfig(): ProcessingConfig {
    return this.config?.processing || this.getDefaultProcessingConfig();
  }

  getLibraryConfig(): LibraryConfig {
    return this.config?.library || this.getDefaultLibraryConfig();
  }

  private getDefaultConfig(): AppConfig {
    return {
      ocr: this.getDefaultOCRConfig(),
      display: this.getDefaultDisplayConfig(),
      processing: this.getDefaultProcessingConfig(),
      library: this.getDefaultLibraryConfig(),
    };
  }

  private getDefaultOCRConfig(): OCRConfig {
    return {
      engine: 'tesseract',
      language: 'ara',
      preprocessingEnabled: true,
      confidenceThreshold: 70,
    };
  }

  private getDefaultDisplayConfig(): DisplayConfig {
    return {
      defaultView: 'text',
      typography: {
        fontSize: 16,
        fontFamily: 'Noto Naskh Arabic',
        fontWeight: 400,
        fontStyle: 'normal',
        lineHeight: 1.8,
        letterSpacing: 0,
        wordSpacing: 0,
        textAlign: 'right',
      },
      layout: {
        marginHorizontal: 48,
        marginVertical: 32,
        columnWidth: 800,
        maxWidth: 1200,
        showPageNumbers: true,
        showProgress: true,
        paragraphSpacing: 16,
      },
      colors: {
        textColor: '#1a1a1a',
        backgroundColor: '#ffffff',
        selectionColor: '#3b82f6',
        linkColor: '#2563eb',
        highlightColors: ['#fef3c7', '#fde68a', '#f59e0b', '#d97706'],
      },
      theme: 'light',
      rightToLeft: true,
      customFonts: [],
      animationsEnabled: true,
    };
  }

  private getDefaultProcessingConfig(): ProcessingConfig {
    return {
      maxConcurrentOCR: 2,
      cacheSize: 500, // MB
      autoProcess: true,
      imagePreprocessing: {
        enhanceContrast: true,
        removeNoise: true,
        correctSkew: true,
        binarize: false,
        sharpen: false,
        contrastLevel: 10,
        brightnessLevel: 0,
      },
      qualitySettings: {
        imageResolution: 300, // DPI
        compressionLevel: 85,
        colorMode: 'grayscale',
      },
    };
  }

  private getDefaultLibraryConfig(): LibraryConfig {
    return {
      defaultImportPath: '',
      autoAddMetadata: true,
      createBackups: true,
      backupPath: '',
      maxRecentBooks: 10,
    };
  }

  // Convenience methods for common operations
  async updateTypographySettings(typography: Partial<DisplayConfig['typography']>): Promise<void> {
    const currentDisplay = this.getDisplayConfig();
    await this.saveConfig({
      display: {
        ...currentDisplay,
        typography: {
          ...currentDisplay.typography,
          ...typography,
        },
      },
    });
  }

  async updateTheme(theme: DisplayConfig['theme']): Promise<void> {
    const currentDisplay = this.getDisplayConfig();
    await this.saveConfig({
      display: {
        ...currentDisplay,
        theme,
      },
    });
  }

  async updateOCREngine(engine: OCRConfig['engine']): Promise<void> {
    const currentOCR = this.getOCRConfig();
    await this.saveConfig({
      ocr: {
        ...currentOCR,
        engine,
      },
    });
  }

  async resetToDefaults(): Promise<void> {
    const defaultConfig = this.getDefaultConfig();
    await this.saveConfig(defaultConfig);
  }
}

// Singleton instance
export const configService = new ConfigService();