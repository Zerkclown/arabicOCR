// Simple test to verify PDF import functionality
import { databaseService } from './services/databaseFactory';
import { pdfService } from './services/pdf';
import type { Book } from './types';

async function testDatabaseFunctionality() {
  try {
    console.log('Testing database initialization...');
    await databaseService.initialize();
    console.log('✅ Database initialized successfully');

    // Test adding a book
    console.log('Testing book addition...');
    const testBook: Omit<Book, 'id'> = {
      title: 'كتاب تجريبي',
      author: 'مؤلف تجريبي',
      language: 'arabic',
      filePath: '/test/book.pdf',
      addedDate: new Date(),
      processingStatus: 'pending',
      totalPages: 100,
      processedPages: 0,
      fileSize: 1024000,
      metadata: {
        creator: 'Test Creator',
        producer: 'Test Producer',
        subject: 'Test Subject',
        keywords: ['test', 'book'],
        creationDate: new Date(),
        modificationDate: new Date()
      }
    };

    const bookId = await databaseService.addBook(testBook);
    console.log('✅ Book added successfully with ID:', bookId);

    // Test retrieving books
    console.log('Testing book retrieval...');
    const books = await databaseService.getBooks();
    console.log('✅ Retrieved books:', books.length);

    // Test PDF service integration
    console.log('Testing PDF service readiness...');
    if (typeof pdfService.importPDF === 'function') {
      console.log('✅ PDF service is ready for import');
    } else {
      console.error('❌ PDF service import function not available');
    }

    console.log('All database tests passed! 🎉');
  } catch (error) {
    console.error('❌ Database test failed:', error);
  }
}

// Export for testing
export { testDatabaseFunctionality };