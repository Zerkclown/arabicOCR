import type { Book, ProcessedPage, ReadingState, Bookmark, TypographyPreset } from '../types';
import { MockDatabaseService } from './mockDatabase';

// Check if we're in a Tauri environment
const isTauriEnvironment = typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__;

class DatabaseServiceFactory {
  private service: any = null;

  async createService() {
    if (this.service) return this.service;

    if (!isTauriEnvironment) {
      console.log('🔧 Detected web environment, using mock database service');
      this.service = new MockDatabaseService();
      return this.service;
    }

    try {
      // Dynamic import for Tauri Database
      const { default: Database } = await import('@tauri-apps/plugin-sql');
      
      // Original DatabaseService class would go here
      // For now, we'll use the mock service
      console.log('🔧 Tauri environment detected but using mock service for testing');
      this.service = new MockDatabaseService();
      return this.service;
    } catch (error) {
      console.warn('Failed to load Tauri database, falling back to mock:', error);
      this.service = new MockDatabaseService();
      return this.service;
    }
  }
}

const factory = new DatabaseServiceFactory();

// Create a proxy that will initialize the service on first use
export const databaseService = new Proxy({}, {
  get: function(target, prop) {
    return async function(...args: any[]) {
      const service = await factory.createService();
      return (service as any)[prop](...args);
    };
  }
}) as {
  initialize(): Promise<void>;
  addBook(book: Omit<Book, 'id'>): Promise<string>;
  getBooks(): Promise<Book[]>;
  getBook(id: string): Promise<Book | null>;
  updateBook(id: string, updates: Partial<Book>): Promise<void>;
  deleteBook(id: string): Promise<void>;
  addProcessedPage(page: ProcessedPage): Promise<void>;
  getProcessedPages(bookId: string): Promise<ProcessedPage[]>;
  saveReadingState(state: ReadingState): Promise<void>;
  getReadingState(bookId: string): Promise<ReadingState | null>;
  addBookmark(bookmark: Bookmark): Promise<void>;
  getBookmarks(bookId: string): Promise<Bookmark[]>;
  deleteBookmark(id: string): Promise<void>;
  saveTypographyPreset(preset: TypographyPreset): Promise<void>;
  getTypographyPresets(): Promise<TypographyPreset[]>;
  deleteTypographyPreset(id: string): Promise<void>;
  getConfig(key: string): Promise<string | null>;
  setConfig(key: string, value: string): Promise<void>;
};