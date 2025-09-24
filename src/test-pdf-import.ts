// Test PDF import functionality
import { pdfService } from './services/pdf';
import { databaseService } from './services/databaseFactory';

export async function testPDFImport() {
  try {
    console.log('🧪 Testing PDF import functionality...');
    
    // Initialize database
    await databaseService.initialize();
    
    // Get initial book count
    const initialBooks = await databaseService.getBooks();
    console.log(`📚 Initial books count: ${initialBooks.length}`);
    
    // Create a mock PDF file for testing
    const mockPDFContent = new Uint8Array([
      37, 80, 68, 70, 45, 49, 46, 52, // %PDF-1.4
      10, 49, 32, 48, 32, 111, 98, 106, // \n1 0 obj
      10, 60, 60, 10, 47, 84, 121, 112, 101, 32, 47, 67, 97, 116, 97, 108, 111, 103, // \n<<\n/Type /Catalog
      10, 47, 80, 97, 103, 101, 115, 32, 50, 32, 48, 32, 82, // \n/Pages 2 0 R
      10, 62, 62, 10, 101, 110, 100, 111, 98, 106, // \n>>\nendobj
      // ... (minimal PDF structure)
    ]);
    
    const mockFile = new File([mockPDFContent], 'test-arabic-book.pdf', {
      type: 'application/pdf'
    });
    
    console.log(`📄 Created mock PDF file: ${mockFile.name} (${mockFile.size} bytes)`);
    
    // Test PDF import
    try {
      const bookId = await pdfService.importPDF(mockFile);
      console.log(`✅ PDF imported successfully with ID: ${bookId}`);
      
      // Verify book was added to database
      const finalBooks = await databaseService.getBooks();
      console.log(`📚 Final books count: ${finalBooks.length}`);
      
      const importedBook = await databaseService.getBook(bookId);
      if (importedBook) {
        console.log(`📖 Imported book details:`, {
          title: importedBook.title,
          author: importedBook.author,
          totalPages: importedBook.totalPages,
          processingStatus: importedBook.processingStatus,
          fileSize: importedBook.fileSize
        });
        return true;
      } else {
        console.error('❌ Book not found in database after import');
        return false;
      }
    } catch (error) {
      console.error('❌ PDF import failed:', error);
      return false;
    }
    
  } catch (error) {
    console.error('❌ Test setup failed:', error);
    return false;
  }
}

// Auto-run test if in development mode
if (import.meta.env.DEV) {
  testPDFImport().then(success => {
    if (success) {
      console.log('🎉 PDF import test passed!');
    } else {
      console.log('💥 PDF import test failed!');
    }
  });
}