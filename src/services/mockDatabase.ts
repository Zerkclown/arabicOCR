// Mock database service for web development (non-Tauri environment)
import type { Book, ProcessedPage, ReadingState, Bookmark, TypographyPreset } from '../types';

let mockBooks: Book[] = [];
let mockProcessedPages: ProcessedPage[] = [];
let nextId = 1;

export class MockDatabaseService {
  async initialize(): Promise<void> {
    console.log('🔧 Mock database initialized (web development mode)');
    // Initialize with some sample data
    if (mockBooks.length === 0) {
      const sampleBook: Book = {
        id: '1',
        title: 'كتاب عربي تجريبي',
        author: 'مؤلف تجريبي',
        language: 'arabic',
        filePath: '/sample/book.pdf',
        addedDate: new Date(),
        processingStatus: 'completed',
        totalPages: 50,
        processedPages: 25,
        fileSize: 1024000,
        metadata: {
          creator: 'Sample Creator',
          subject: 'تطوير البرمجيات',
          keywords: ['تجربة', 'كتاب']
        }
      };
      mockBooks.push(sampleBook);
    }
  }

  async addBook(book: Omit<Book, 'id'>): Promise<string> {
    const id = (nextId++).toString();
    const newBook: Book = { ...book, id };
    mockBooks.push(newBook);
    console.log('📚 Mock: Added book with ID:', id);
    return id;
  }

  async getBooks(): Promise<Book[]> {
    console.log('📚 Mock: Retrieved', mockBooks.length, 'books');
    return [...mockBooks];
  }

  async getBook(id: string): Promise<Book | null> {
    return mockBooks.find(book => book.id === id) || null;
  }

  async updateBook(id: string, updates: Partial<Book>): Promise<void> {
    const index = mockBooks.findIndex(book => book.id === id);
    if (index !== -1) {
      mockBooks[index] = { ...mockBooks[index], ...updates };
    }
  }

  async deleteBook(id: string): Promise<void> {
    mockBooks = mockBooks.filter(book => book.id !== id);
  }

  // Other mock methods
  async addProcessedPage(page: ProcessedPage): Promise<void> {
    // Remove existing page with same bookId and pageNumber
    mockProcessedPages = mockProcessedPages.filter(p => 
      !(p.bookId === page.bookId && p.pageNumber === page.pageNumber)
    );
    // Add new page
    mockProcessedPages.push(page);
    console.log('📄 Mock: Added processed page', page.pageNumber, 'for book', page.bookId);
  }

  async getProcessedPages(bookId: string): Promise<ProcessedPage[]> {
    const pages = mockProcessedPages.filter(p => p.bookId === bookId);
    console.log('📄 Mock: Retrieved', pages.length, 'processed pages for book', bookId);
    return pages;
  }

  async saveReadingState(state: ReadingState): Promise<void> {
    console.log('💾 Mock: Saved reading state for book', state.bookId);
  }

  async getReadingState(bookId: string): Promise<ReadingState | null> {
    return null;
  }

  async addBookmark(bookmark: Bookmark): Promise<void> {
    console.log('🔖 Mock: Added bookmark for book', bookmark.bookId);
  }

  async getBookmarks(bookId: string): Promise<Bookmark[]> {
    return [];
  }

  async deleteBookmark(id: string): Promise<void> {
    console.log('🗑️ Mock: Deleted bookmark', id);
  }

  async saveTypographyPreset(preset: TypographyPreset): Promise<void> {
    console.log('🎨 Mock: Saved typography preset', preset.name);
  }

  async getTypographyPresets(): Promise<TypographyPreset[]> {
    return [];
  }

  async deleteTypographyPreset(id: string): Promise<void> {
    console.log('🗑️ Mock: Deleted typography preset', id);
  }

  async getConfig(key: string): Promise<string | null> {
    return null;
  }

  async setConfig(key: string, value: string): Promise<void> {
    console.log('⚙️ Mock: Set config', key, '=', value);
  }
}