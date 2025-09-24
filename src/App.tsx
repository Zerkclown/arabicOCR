import { useState, useEffect } from 'react';
import LibraryView from './components/LibraryView';
import { ReadingView } from './components/ReadingView';
import { databaseService } from './services/databaseFactory';
import { testDatabaseFunctionality } from './test-import';
import type { Book } from './types';

export type AppView = 'library' | 'reading';

function App() {
  const [currentView, setCurrentView] = useState<AppView>('library');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('🚀 Starting app initialization...');
        await databaseService.initialize();
        console.log('✅ Database initialized successfully');
        
        // Run database test in development
        if (import.meta.env.DEV) {
          console.log('🧪 Running database tests...');
          await testDatabaseFunctionality();
        }
        
        setIsInitialized(true);
        console.log('🎉 App initialization complete!');
      } catch (error) {
        console.error('❌ Failed to initialize app:', error);
      }
    };

    initializeApp();
  }, []);

  const handleOpenBook = (book: Book) => {
    setSelectedBook(book);
    setCurrentView('reading');
  };

  const handleBackToLibrary = () => {
    setCurrentView('library');
    setSelectedBook(null);
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold text-gray-700 mb-2">تهيئة قارئ الكتب العربية</h2>
          <p className="text-gray-500">جاري تحضير التطبيق...</p>
          <div className="mt-4 text-sm text-blue-600">
            <p>🔧 Web Development Mode</p>
            <p>📚 Mock Database Active</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {currentView === 'library' ? (
        <LibraryView onOpenBook={handleOpenBook} />
      ) : (
        selectedBook && (
          <ReadingView 
            book={selectedBook} 
            onBackToLibrary={handleBackToLibrary} 
          />
        )
      )}
    </div>
  );
}

export default App;
