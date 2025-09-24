import * as pdfjsLib from 'pdfjs-dist';
import type { Book, BookMetadata, PDFProcessor, PageImage } from '../types';
import { databaseService } from './databaseFactory';
import { tesseractOCR } from './ocr';

// Set worker source for PDF.js - use local file
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export class PDFService implements PDFProcessor {
  private readonly pdfDataStore = new Map<string, string>(); // Store PDF data as base64
  private readonly progressEvents = new EventTarget(); // For progress tracking

  // Progress tracking methods
  onProgress(callback: (progress: { bookId: string; currentPage: number; totalPages: number; percentage: number; status: string }) => void) {
    const handler = (event: Event) => {
      const customEvent = event as CustomEvent;
      callback(customEvent.detail);
    };
    this.progressEvents.addEventListener('progress', handler);
    return () => this.progressEvents.removeEventListener('progress', handler);
  }

  private emitProgress(bookId: string, currentPage: number, totalPages: number, status: string) {
    const percentage = Math.round((currentPage / totalPages) * 100);
    const progressEvent = new CustomEvent('progress', {
      detail: { bookId, currentPage, totalPages, percentage, status }
    });
    this.progressEvents.dispatchEvent(progressEvent);
  }

  // Helper method to create a safe copy of buffer data for PDF.js
  private createSafeBuffer(buffer: ArrayBuffer | Uint8Array): Uint8Array {
    if (buffer instanceof Uint8Array) {
      // Create a completely independent copy
      const safeCopy = new Uint8Array(new ArrayBuffer(buffer.byteLength));
      safeCopy.set(buffer);
      return safeCopy;
    } else {
      // Convert ArrayBuffer to independent Uint8Array
      const safeCopy = new Uint8Array(new ArrayBuffer(buffer.byteLength));
      safeCopy.set(new Uint8Array(buffer));
      return safeCopy;
    }
  }

  async importPDF(file: File): Promise<string> {
    try {
      console.log('🔄 Starting PDF import for:', file.name, `(${file.size} bytes)`);
      
      // Check file size limits (localStorage has ~5-10MB limit, base64 adds 33% overhead)
      // So we limit to 3MB raw file size to be safe
      const MAX_FILE_SIZE = 3 * 1024 * 1024; // 3MB
      if (file.size > MAX_FILE_SIZE) {
        throw new Error(`File size (${Math.round(file.size / 1024 / 1024)}MB) exceeds limit of ${Math.round(MAX_FILE_SIZE / 1024 / 1024)}MB. Please use a smaller PDF file.`);
      }
      
      // Read file as array buffer and create completely independent copy to avoid worker transfer issues
      console.log('📖 Reading file as array buffer...');
      const arrayBuffer = await file.arrayBuffer();
      // Create a completely independent copy by copying byte by byte
      const uint8Array = new Uint8Array(new ArrayBuffer(arrayBuffer.byteLength));
      uint8Array.set(new Uint8Array(arrayBuffer));
      console.log('✅ File read successfully, size:', uint8Array.byteLength, 'bytes');
      
      // Extract metadata
      console.log('📊 Extracting metadata...');
      const metadata = await this.extractMetadata(file.name, uint8Array);
      console.log('✅ Metadata extracted:', metadata);
      
      // Get page count
      console.log('📄 Getting page count...');
      const pageCount = await this.getPageCountFromBuffer(uint8Array);
      console.log('✅ Page count:', pageCount);
      
      // Create book entry
      console.log('📚 Creating book entry...');
      const book: Omit<Book, 'id'> = {
        title: this.extractTitleFromFilename(file.name),
        author: metadata.creator || undefined,
        language: 'arabic',
        filePath: file.name, // In a real app, this would be a proper file path
        addedDate: new Date(),
        processingStatus: 'pending',
        totalPages: pageCount,
        processedPages: 0,
        fileSize: file.size,
        metadata,
      };
      console.log('✅ Book entry created:', book);
      
      // Save to database
      console.log('💾 Saving to database...');
      const bookId = await databaseService.addBook(book);
      console.log('✅ Book saved with ID:', bookId);
      
      // Store PDF data (in a real app, this would be saved to file system)
      console.log('💿 Storing PDF data...');
      await this.storePDFData(bookId, uint8Array);
      console.log('✅ PDF data stored');
      
      // Queue for OCR processing
      console.log('⏳ Queuing for OCR processing...');
      await this.queueForProcessing(bookId);
      console.log('✅ Queued for processing');
      
      console.log('🎉 PDF imported successfully:', bookId);
      return bookId;
      
    } catch (error) {
      console.error('❌ Failed to import PDF:', error);
      if (error instanceof Error) {
        console.error('Error details:', {
          name: error.name,
          message: error.message,
          stack: error.stack
        });
        throw new Error(`Failed to import PDF: ${error.message}`);
      } else {
        throw new Error(`Failed to import PDF: ${String(error)}`);
      }
    }
  }

  async extractMetadata(filePath: string, arrayBuffer?: ArrayBuffer | Uint8Array): Promise<BookMetadata> {
    try {
      const buffer = arrayBuffer || await this.loadPDFBuffer(filePath);
      const safeBuffer = this.createSafeBuffer(buffer);
      const pdf = await pdfjsLib.getDocument({ data: safeBuffer }).promise;
      
      const metadata = await pdf.getMetadata();
      const info = metadata.info as any;
      
      return {
        creator: info?.Author || undefined,
        producer: info?.Producer || undefined,
        creationDate: info?.CreationDate ? new Date(info.CreationDate) : undefined,
        modificationDate: info?.ModDate ? new Date(info.ModDate) : undefined,
        subject: info?.Subject || undefined,
        keywords: info?.Keywords ? info.Keywords.split(',').map((k: string) => k.trim()) : undefined,
      };
      
    } catch (error) {
      console.error('Failed to extract PDF metadata:', error);
      return {};
    }
  }

  async getPageCount(filePath: string): Promise<number> {
    try {
      const buffer = await this.loadPDFBuffer(filePath);
      return await this.getPageCountFromBuffer(buffer);
    } catch (error) {
      console.error('Failed to get page count:', error);
      return 0;
    }
  }

  private async getPageCountFromBuffer(arrayBuffer: ArrayBuffer | Uint8Array): Promise<number> {
    const safeBuffer = this.createSafeBuffer(arrayBuffer);
    const pdf = await pdfjsLib.getDocument({ data: safeBuffer }).promise;
    return pdf.numPages;
  }

  async extractPages(filePath: string): Promise<PageImage[]> {
    try {
      const buffer = await this.loadPDFBuffer(filePath);
      const safeBuffer = this.createSafeBuffer(buffer);
      const pdf = await pdfjsLib.getDocument({ data: safeBuffer }).promise;
      
      const pages: PageImage[] = [];
      
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 2.0 });
        
        // Create canvas
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d')!;
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        // Render page to canvas
        await page.render({
          canvasContext: context,
          viewport: viewport,
          canvas: canvas,
        }).promise;
        
        // Convert to buffer
        const imageDataUrl = canvas.toDataURL('image/png');
        const imageBuffer = this.dataURLToBuffer(imageDataUrl);
        
        pages.push({
          pageNumber: pageNum,
          imageBuffer,
          width: viewport.width,
          height: viewport.height,
          dpi: 144, // 2.0 scale * 72 DPI
        });
      }
      
      return pages;
      
    } catch (error) {
      console.error('Failed to extract pages:', error);
      throw error;
    }
  }

  async extractText(filePath: string, pageNumber?: number): Promise<string> {
    try {
      const buffer = await this.loadPDFBuffer(filePath);
      const safeBuffer = this.createSafeBuffer(buffer);
      const pdf = await pdfjsLib.getDocument({ data: safeBuffer }).promise;
      
      if (pageNumber) {
        // Extract text from specific page
        const page = await pdf.getPage(pageNumber);
        const textContent = await page.getTextContent();
        return textContent.items
          .map((item: any) => item.str)
          .join(' ');
      } else {
        // Extract text from all pages
        let fullText = '';
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map((item: any) => item.str)
            .join(' ');
          fullText += pageText + '\n\n';
        }
        return fullText;
      }
      
    } catch (error) {
      console.error('Failed to extract text:', error);
      return '';
    }
  }

    async renderPageToCanvas(filePath: string, pageNumber: number, scale: number = 1.0): Promise<HTMLCanvasElement> {
    const buffer = await this.loadPDFBuffer(filePath);
    const safeBuffer = this.createSafeBuffer(buffer);
    const pdf = await pdfjsLib.getDocument({ data: safeBuffer }).promise;
    const page = await pdf.getPage(pageNumber);
    
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    
    const renderContext = {
      canvasContext: context,
      viewport: viewport,
      canvas: canvas,
    };
    
    await page.render(renderContext).promise;
    return canvas;
  }

  // Render page to canvas using bookId (for stored PDF data)
  async renderPageToCanvasFromBookId(bookId: string, pageNumber: number, scale: number = 1.0): Promise<HTMLCanvasElement> {
    // Get stored PDF data
    const storedData = localStorage.getItem(`pdf_${bookId}`);
    if (!storedData) {
      throw new Error('PDF data not found for book');
    }
    
    const buffer = this.base64ToArrayBuffer(storedData);
    const safeBuffer = this.createSafeBuffer(buffer);
    const pdf = await pdfjsLib.getDocument({ data: safeBuffer }).promise;
    const page = await pdf.getPage(pageNumber);
    
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    
    const renderContext = {
      canvasContext: context,
      viewport: viewport,
      canvas: canvas,
    };
    
    await page.render(renderContext).promise;
    return canvas;
  }

  // Utility methods
  private extractTitleFromFilename(filename: string): string {
    // Remove file extension and clean up filename
    const nameWithoutExt = filename.replace(/\.[^/.]+$/, '');
    
    // Replace underscores and hyphens with spaces
    let title = nameWithoutExt.replace(/[_-]/g, ' ');
    
    // Capitalize first letter of each word
    title = title.replace(/\b\w+/g, (word) => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    );
    
    return title;
  }

  private async loadPDFBuffer(filePath: string): Promise<ArrayBuffer> {
    // In a real implementation, this would load from file system
    // For now, load from localStorage
    console.log(`📖 Loading PDF data for: ${filePath}`);
    const storedData = localStorage.getItem(`pdf_${filePath}`);
    if (storedData) {
      console.log(`✅ Found PDF data, size: ${Math.round(storedData.length / 1024)}KB (base64)`);
      const buffer = this.base64ToArrayBuffer(storedData);
      return buffer;
    }
    
    console.error(`❌ PDF data not found for: ${filePath}`);
    console.log('Available PDF data keys:', Object.keys(localStorage).filter(key => key.startsWith('pdf_')));
    throw new Error(`PDF data not found for book: ${filePath}. The file may have been too large to store or there was an error during import.`);
  }

  private async storePDFData(bookId: string, arrayBuffer: ArrayBuffer | Uint8Array): Promise<void> {
    // In a real implementation, this would save to file system
    // For demo purposes, we'll store in localStorage (not recommended for production)
    try {
      const base64 = this.arrayBufferToBase64(arrayBuffer);
      const sizeKB = Math.round(base64.length / 1024);
      console.log(`💾 Storing PDF data: ${sizeKB}KB (base64)`);
      
      // Check if we can actually store this data
      const testKey = `pdf_${bookId}`;
      localStorage.setItem(testKey, base64);
      console.log('✅ PDF data stored successfully in localStorage');
    } catch (error) {
      console.error('❌ Failed to store PDF data in localStorage:', error);
      // Provide specific error messages for common issues
      if (error instanceof Error) {
        if (error.name === 'QuotaExceededError' || error.message.includes('quota')) {
          throw new Error('File too large for browser storage. Please use a smaller PDF file (under 3MB).');
        }
        throw new Error(`Failed to store PDF data: ${error.message}`);
      }
      throw new Error('Failed to store PDF data: Unknown error');
    }
  }

  private dataURLToBuffer(dataURL: string): Uint8Array {
    const base64 = dataURL.split(',')[1];
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    return bytes;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    return bytes.buffer;
  }

  // Processing queue management
  async queueForProcessing(bookId: string): Promise<void> {
    // Add book to processing queue for OCR processing
    console.log(`Queuing book ${bookId} for OCR processing`);
    
    try {
      // Update book status
      await databaseService.updateBook(bookId, {
        processingStatus: 'processing'
      });
      
      // Start OCR processing
      setTimeout(async () => {
        await this.processWithOCR(bookId);
      }, 1000);
      
    } catch (error) {
      console.error('Failed to queue book for processing:', error);
      await databaseService.updateBook(bookId, {
        processingStatus: 'error'
      });
    }
  }

  private async processWithOCR(bookId: string): Promise<void> {
    try {
      const book = await databaseService.getBook(bookId);
      if (!book) return;

      console.log(`🔍 Starting OCR processing for book: ${book.title}`);
      this.emitProgress(bookId, 0, book.totalPages, 'Initializing OCR...');

      // Initialize OCR service
      await tesseractOCR.initialize();
      this.emitProgress(bookId, 0, book.totalPages, 'OCR initialized, processing pages...');

      // Process each page
      for (let pageNum = 1; pageNum <= book.totalPages; pageNum++) {
        try {
          console.log(`📄 Processing page ${pageNum}/${book.totalPages}`);
          this.emitProgress(bookId, pageNum, book.totalPages, `Processing page ${pageNum}...`);

          // Render page to canvas using stored PDF data
          const canvas = await this.renderPageToCanvasFromBookId(bookId, pageNum, 2.0);
          
          // Process with OCR
          const ocrResult = await tesseractOCR.processImageCanvas(canvas);
          
          // Create processed page entry
          const processedPage = {
            bookId,
            pageNumber: pageNum,
            ocrText: ocrResult.text,
            confidence: ocrResult.confidence,
            htmlContent: this.formatTextAsHTML(ocrResult.text, pageNum),
            imagePath: `page_${bookId}_${pageNum}.png`,
            boundingBoxes: ocrResult.boundingBoxes,
            processingDate: new Date(),
            processingDuration: ocrResult.processingTime,
          };
          
          await databaseService.addProcessedPage(processedPage);
          
          // Update progress
          await databaseService.updateBook(bookId, {
            processedPages: pageNum
          });

          console.log(`✅ Page ${pageNum} processed successfully (confidence: ${(ocrResult.confidence * 100).toFixed(1)}%)`);
          this.emitProgress(bookId, pageNum, book.totalPages, `Page ${pageNum} completed`);
          
        } catch (pageError) {
          console.error(`❌ Failed to process page ${pageNum}:`, pageError);
          this.emitProgress(bookId, pageNum, book.totalPages, `Error on page ${pageNum}`);
          // Continue with next page
        }
      }

      // Mark as completed
      await databaseService.updateBook(bookId, {
        processingStatus: 'completed'
      });

      console.log(`🎉 OCR processing completed for book ${bookId}`);
      this.emitProgress(bookId, book.totalPages, book.totalPages, 'OCR processing completed!');
      
    } catch (error) {
      console.error('❌ OCR processing failed:', error);
      await databaseService.updateBook(bookId, {
        processingStatus: 'error'
      });
      this.emitProgress(bookId, 0, 0, 'OCR processing failed');
    }
  }

  private formatTextAsHTML(text: string, pageNumber: number): string {
    // Basic HTML formatting for Arabic text
    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim());
    
    return `
      <div class="arabic-text" dir="rtl">
        <div class="page-header">
          <span class="page-number">الصفحة ${pageNumber}</span>
        </div>
        ${paragraphs.map(p => `<p class="arabic-paragraph">${p.trim()}</p>`).join('\n')}
      </div>
    `;
  }
}

// Create singleton instance
export const pdfService = new PDFService();