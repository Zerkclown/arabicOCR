import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Settings, BookOpen, Type, Bookmark, Search } from 'lucide-react';
import type { Book, ViewType, ReadingState } from '../types';
import { databaseService } from '../services/databaseFactory';
import { pdfService } from '../services/pdf';

interface ReadingViewProps {
  book: Book;
  onBackToLibrary: () => void;
}

export function ReadingView({ book, onBackToLibrary }: ReadingViewProps) {
  const [currentView, setCurrentView] = useState<ViewType>('text');
  const [currentPage, setCurrentPage] = useState(1);
  const [readingState, setReadingState] = useState<ReadingState | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [typographyPanelOpen, setTypographyPanelOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadReadingState();
  }, [book.id]);

  const loadReadingState = async () => {
    try {
      const state = await databaseService.getReadingState(book.id);
      if (state) {
        setReadingState(state);
        setCurrentPage(state.currentPage);
        setCurrentView(state.currentView);
      } else {
        // Create initial reading state
        const initialState: ReadingState = {
          bookId: book.id,
          currentPage: 1,
          currentView: 'text',
          scrollPosition: 0,
          lastReadDate: new Date(),
          readingProgress: 0,
          bookmarks: [],
        };
        setReadingState(initialState);
      }
    } catch (error) {
      console.error('Failed to load reading state:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveReadingState = async () => {
    if (!readingState) return;

    try {
      const updatedState: ReadingState = {
        ...readingState,
        currentPage,
        currentView,
        lastReadDate: new Date(),
      };
      
      await databaseService.saveReadingState(updatedState);
      setReadingState(updatedState);
    } catch (error) {
      console.error('Failed to save reading state:', error);
    }
  };

  useEffect(() => {
    const saveTimer = setTimeout(() => {
      saveReadingState();
    }, 1000); // Auto-save after 1 second of inactivity

    return () => clearTimeout(saveTimer);
  }, [currentPage, currentView]);

  const handleViewChange = (newView: ViewType) => {
    setCurrentView(newView);
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= book.totalPages) {
      setCurrentPage(newPage);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري تحميل الكتاب...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="bg-white shadow-sm border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4 rtl:space-x-reverse">
            <button
              onClick={onBackToLibrary}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            
            <div className="text-right">
              <h1 className="text-lg font-semibold text-gray-900">{book.title}</h1>
              {book.author && <p className="text-sm text-gray-600">{book.author}</p>}
            </div>
          </div>

          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            {/* View Toggle */}
            <div className="flex border border-gray-300 rounded-lg">
              <button
                onClick={() => handleViewChange('text')}
                className={`px-3 py-1 text-sm ${
                  currentView === 'text'
                    ? 'bg-blue-50 text-blue-600 border-blue-200'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                نص
              </button>
              <button
                onClick={() => handleViewChange('pdf')}
                className={`px-3 py-1 text-sm ${
                  currentView === 'pdf'
                    ? 'bg-blue-50 text-blue-600 border-blue-200'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                PDF
              </button>
              <button
                onClick={() => handleViewChange('dual')}
                className={`px-3 py-1 text-sm ${
                  currentView === 'dual'
                    ? 'bg-blue-50 text-blue-600 border-blue-200'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                مزدوج
              </button>
            </div>

            {/* Page Navigation */}
            <div className="flex items-center space-x-2 rtl:space-x-reverse border border-gray-300 rounded-lg px-3 py-1">
              <label className="text-sm text-gray-600">صفحة</label>
              <input
                type="number"
                min="1"
                max={book.totalPages}
                value={currentPage}
                onChange={(e) => handlePageChange(parseInt(e.target.value) || 1)}
                className="w-16 text-sm text-center border-none focus:outline-none"
              />
              <span className="text-sm text-gray-600">من {book.totalPages}</span>
            </div>

            {/* Action Buttons */}
            <button
              onClick={() => setTypographyPanelOpen(!typographyPanelOpen)}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
              title="إعدادات الخط"
            >
              <Type className="w-5 h-5" />
            </button>

            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
              title="العلامات المرجعية"
            >
              <Bookmark className="w-5 h-5" />
            </button>

            <button className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg">
              <Search className="w-5 h-5" />
            </button>

            <button className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg">
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex relative">
        {/* Typography Panel */}
        {typographyPanelOpen && (
          <div className="w-80 bg-gray-50 border-l border-gray-200 p-4 overflow-y-auto">
            <TypographyPanel book={book} />
          </div>
        )}

        {/* Reading Area */}
        <div className="flex-1 relative">
          {currentView === 'dual' ? (
            <div className="flex h-full">
              <div className="w-1/2 border-l border-gray-200">
                <PDFViewer book={book} currentPage={currentPage} />
              </div>
              <div className="w-1/2">
                <TextViewer book={book} currentPage={currentPage} />
              </div>
            </div>
          ) : currentView === 'pdf' ? (
            <PDFViewer book={book} currentPage={currentPage} />
          ) : (
            <TextViewer book={book} currentPage={currentPage} />
          )}
        </div>

        {/* Sidebar */}
        {sidebarOpen && (
          <div className="w-80 bg-gray-50 border-r border-gray-200 p-4 overflow-y-auto">
            <BookmarkSidebar book={book} />
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="bg-gray-50 border-t px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4 rtl:space-x-reverse">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              السابق
            </button>
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= book.totalPages}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              التالي
            </button>
          </div>

          <div className="text-sm text-gray-600">
            التقدم: {Math.round((currentPage / book.totalPages) * 100)}%
          </div>
        </div>
      </footer>
    </div>
  );
}

// Sub-components
function PDFViewer({ book, currentPage }: { book: Book; currentPage: number }) {
  const [pdfCanvas, setPdfCanvas] = useState<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    renderPDFPage();
  }, [book.id, currentPage]);

  const renderPDFPage = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Import PDF service dynamically
      const { pdfService } = await import('../services/pdf');
      
      // Render the PDF page to canvas using book ID
      console.log('🎨 Rendering PDF page', currentPage, 'for book', book.title);
      const canvas = await pdfService.renderPageToCanvasFromBookId(book.id, currentPage, 1.5);
      setPdfCanvas(canvas);
      
    } catch (error) {
      console.error('❌ Failed to render PDF page:', error);
      setError(error instanceof Error ? error.message : 'فشل في عرض الصفحة');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري تحميل الصفحة...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full bg-gray-100 flex items-center justify-center">
        <div className="text-center text-red-500">
          <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
            ⚠️
          </div>
          <h3 className="text-lg font-medium mb-2">خطأ في العرض</h3>
          <p className="text-sm">{error}</p>
          <button 
            onClick={renderPDFPage}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-100 overflow-auto flex items-center justify-center p-4">
      {pdfCanvas && (
        <div className="bg-white shadow-lg rounded-lg p-4">
          <canvas
            ref={(ref) => {
              if (ref && pdfCanvas) {
                // Clear existing content and append the rendered canvas
                ref.width = pdfCanvas.width;
                ref.height = pdfCanvas.height;
                const ctx = ref.getContext('2d');
                if (ctx) {
                  ctx.drawImage(pdfCanvas, 0, 0);
                }
              }
            }}
            className="max-w-full max-h-full"
            style={{ maxWidth: '100%', height: 'auto' }}
          />
        </div>
      )}
    </div>
  );
}

function TextViewer({ book, currentPage }: { book: Book; currentPage: number }) {
  const [processedPage, setProcessedPage] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadProcessedPage = useCallback(async () => {
    try {
      setLoading(true);
      const pages = await databaseService.getProcessedPages(book.id);
      const page = pages.find(p => p.pageNumber === currentPage);
      setProcessedPage(page);
    } catch (error) {
      console.error('Failed to load processed page:', error);
    } finally {
      setLoading(false);
    }
  }, [book.id, currentPage]);

  useEffect(() => {
    loadProcessedPage();
  }, [loadProcessedPage]);

  useEffect(() => {
    // Listen for OCR progress updates to refresh when processing completes
    const unsubscribe = pdfService.onProgress((progress) => {
      if (progress.bookId === book.id && progress.percentage === 100) {
        // Reload processed pages when OCR completes
        setTimeout(() => loadProcessedPage(), 1000);
      }
    });

    return () => unsubscribe();
  }, [book.id, loadProcessedPage]);

  if (loading) {
    return (
      <div className="h-full bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">جاري تحميل النص...</p>
        </div>
      </div>
    );
  }

  if (!processedPage) {
    return (
      <div className="h-full bg-white flex items-center justify-center">
        <div className="text-center text-gray-500">
          <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
            ⚠️
          </div>
          <h3 className="text-lg font-medium mb-2">الصفحة غير معالجة</h3>
          <p className="text-sm">الصفحة {currentPage} لم تتم معالجتها بعد</p>
          <button className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            معالجة الصفحة
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-white overflow-y-auto custom-scrollbar">
      <div className="max-w-4xl mx-auto p-8">
        <div 
          className="arabic-text prose prose-lg max-w-none"
          dangerouslySetInnerHTML={{ __html: processedPage.htmlContent }}
        />
      </div>
    </div>
  );
}

function TypographyPanel({ book }: { book: Book }) {
  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold text-gray-900">إعدادات الخط</h3>
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            نوع الخط
          </label>
          <select className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500">
            <option>Noto Naskh Arabic</option>
            <option>Cairo</option>
            <option>Amiri</option>
            <option>IBM Plex Sans Arabic</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            حجم الخط: 16px
          </label>
          <input
            type="range"
            min="12"
            max="32"
            defaultValue="16"
            className="w-full"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            المسافة بين السطور: 1.6
          </label>
          <input
            type="range"
            min="1"
            max="3"
            step="0.1"
            defaultValue="1.6"
            className="w-full"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            المحاذاة
          </label>
          <div className="flex space-x-2 rtl:space-x-reverse">
            <button className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50">
              يمين
            </button>
            <button className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50">
              وسط
            </button>
            <button className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50">
              ضبط
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            نمط القراءة
          </label>
          <div className="space-y-2">
            <button className="w-full px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50 text-right">
              فاتح
            </button>
            <button className="w-full px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50 text-right">
              داكن
            </button>
            <button className="w-full px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50 text-right">
              بني فاتح
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BookmarkSidebar({ book }: { book: Book }) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-900">العلامات المرجعية</h3>
      
      <div className="text-center text-gray-500 py-8">
        <Bookmark className="w-12 h-12 mx-auto mb-4 text-gray-300" />
        <p className="text-sm">لا توجد علامات مرجعية</p>
        <button className="mt-2 text-sm text-blue-600 hover:text-blue-700">
          إضافة علامة مرجعية
        </button>
      </div>
    </div>
  );
}