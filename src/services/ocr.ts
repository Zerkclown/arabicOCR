import Tesseract from 'tesseract.js';
import type { OCREngine, OCRResult, OCROptions } from '../types';

export class TesseractOCRService implements OCREngine {
  private worker: Tesseract.Worker | null = null;
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      console.log('🔧 Initializing Tesseract OCR...');
      this.worker = await Tesseract.createWorker('ara', 1, {
        logger: m => console.log('Tesseract:', m)
      });

      this.initialized = true;
      console.log('✅ Tesseract OCR initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize Tesseract OCR:', error);
      throw error;
    }
  }

  async processImage(imageBuffer: Uint8Array, _options?: OCROptions): Promise<OCRResult> {
    if (!this.worker || !this.initialized) {
      await this.initialize();
    }

    if (!this.worker) {
      throw new Error('OCR worker not initialized');
    }

    try {
      const startTime = Date.now();
      console.log('🔍 Starting OCR processing...');

      // Perform OCR
      const result = await this.worker.recognize(imageBuffer);
      const processingTime = Date.now() - startTime;

      console.log(`✅ OCR completed in ${processingTime}ms, confidence: ${result.data.confidence}%`);

      // Convert Tesseract result to our OCRResult format
      const ocrResult: OCRResult = {
        text: result.data.text.trim(),
        confidence: result.data.confidence / 100, // Convert to 0-1 scale
        boundingBoxes: [], // Will be populated if word-level data is available
        words: [], // Will be populated if word-level data is available
        processingTime
      };

      return ocrResult;
    } catch (error) {
      console.error('❌ OCR processing failed:', error);
      throw new Error(`OCR processing failed: ${error}`);
    }
  }

  async processImageCanvas(canvas: HTMLCanvasElement, _options?: OCROptions): Promise<OCRResult> {
    if (!this.worker || !this.initialized) {
      await this.initialize();
    }

    if (!this.worker) {
      throw new Error('OCR worker not initialized');
    }

    try {
      const startTime = Date.now();
      console.log('🔍 Starting OCR processing from canvas...');

      // Perform OCR directly on canvas
      const result = await this.worker.recognize(canvas);
      const processingTime = Date.now() - startTime;

      console.log(`✅ OCR completed in ${processingTime}ms, confidence: ${result.data.confidence}%`);

      // Convert Tesseract result to our OCRResult format
      const ocrResult: OCRResult = {
        text: result.data.text.trim(),
        confidence: result.data.confidence / 100, // Convert to 0-1 scale
        boundingBoxes: [], // Simplified for now
        words: [], // Simplified for now
        processingTime
      };

      return ocrResult;
    } catch (error) {
      console.error('❌ OCR processing failed:', error);
      throw new Error(`OCR processing failed: ${error}`);
    }
  }

  getLanguages(): string[] {
    return ['ara', 'eng', 'ara+eng']; // Arabic, English, and combined
  }

  async setLanguage(language: string): Promise<void> {
    if (!this.worker) {
      throw new Error('OCR worker not initialized');
    }

    try {
      // For now, we'll need to recreate the worker with the new language
      await this.terminate();
      this.worker = await Tesseract.createWorker(language, 1, {
        logger: m => console.log('Tesseract:', m)
      });
      this.initialized = true;
      console.log(`✅ OCR language set to: ${language}`);
    } catch (error) {
      console.error(`❌ Failed to set OCR language to ${language}:`, error);
      throw error;
    }  
  }

  async isAvailable(): Promise<boolean> {
    try {
      if (!this.initialized) {
        await this.initialize();
      }
      return this.worker !== null;
    } catch {
      return false;
    }
  }

  async terminate(): Promise<void> {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
      this.initialized = false;
      console.log('🔧 Tesseract OCR worker terminated');
    }
  }

  // Helper methods for future enhancement
  // private convertBoundingBoxes and convertWordInfo methods can be added later
  // when word-level data extraction is implemented

  // Helper method to preprocess image for better OCR results
  async preprocessImage(canvas: HTMLCanvasElement): Promise<HTMLCanvasElement> {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get canvas context');

    // Create a new canvas for preprocessing
    const processedCanvas = document.createElement('canvas');
    processedCanvas.width = canvas.width;
    processedCanvas.height = canvas.height;
    const processedCtx = processedCanvas.getContext('2d');
    if (!processedCtx) throw new Error('Could not get processed canvas context');

    // Draw original image
    processedCtx.drawImage(canvas, 0, 0);

    // Get image data for processing
    const imageData = processedCtx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Convert to grayscale and enhance contrast
    for (let i = 0; i < data.length; i += 4) {
      // Convert to grayscale
      const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      
      // Enhance contrast (simple thresholding)
      const enhanced = gray > 128 ? 255 : 0;
      
      data[i] = enhanced;     // Red
      data[i + 1] = enhanced; // Green
      data[i + 2] = enhanced; // Blue
      // Alpha channel remains unchanged
    }

    // Put the processed image data back
    processedCtx.putImageData(imageData, 0, 0);

    return processedCanvas;
  }
}

// Create and export singleton instance
export const tesseractOCR = new TesseractOCRService();