import React, { useState, useEffect } from 'react';
import { Plus, Search, Grid, List, Settings, BookOpen } from 'lucide-react';
import { databaseService } from '../services/databaseFactory';
import { pdfService } from '../services/pdf';
import { tesseractOCR } from '../services/ocr';
import type { Book, ProcessingStatus } from '../types';

interface LibraryViewProps {
  onOpenBook?: (book: Book) => void;
}

const LibraryView: React.FC<LibraryViewProps> = ({ onOpenBook }) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'addedDate' | 'status'>('addedDate');
  const [showFilters, setShowFilters] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<Map<string, { currentPage: number; totalPages: number; percentage: number; status: string }>>(new Map());
  const [showProgressBar, setShowProgressBar] = useState(true);
  const [hasActiveProgress, setHasActiveProgress] = useState(false);

  useEffect(() => {
    loadBooks();
    
    // Set up OCR progress tracking
    const unsubscribe = pdfService.onProgress((progress) => {
      setOcrProgress(prev => {
        const newMap = new Map(prev);
        newMap.set(progress.bookId, progress);
        
        // Update active progress state
        setHasActiveProgress(newMap.size > 0);
        
        // Remove completed progress after 5 seconds but keep the bar visible
        if (progress.percentage === 100 || progress.status.includes('completed')) {
          setTimeout(() => {
            setOcrProgress(current => {
              const updated = new Map(current);
              updated.delete(progress.bookId);
              setHasActiveProgress(updated.size > 0);
              return updated;
            });
          }, 5000);
        }
        
        return newMap;
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const loadBooks = async () => {
    try {
      const allBooks = await databaseService.getBooks();
      setBooks(allBooks);
    } catch (error) {
      console.error('Error loading books:', error);
    }
  };

  const handleFileImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const MAX_FILE_SIZE = 3 * 1024 * 1024; // 3MB limit

    for (const file of Array.from(files)) {
      if (file.type === 'application/pdf') {
        // Check file size before attempting import
        if (file.size > MAX_FILE_SIZE) {
          const fileSizeMB = Math.round(file.size / 1024 / 1024);
          const maxSizeMB = Math.round(MAX_FILE_SIZE / 1024 / 1024);
          alert(`الملف كبير جداً: ${file.name}\nحجم الملف: ${fileSizeMB}MB\nالحد الأقصى المسموح: ${maxSizeMB}MB\n\nيرجى استخدام ملف أصغر أو ضغط الملف أولاً.`);
          continue;
        }

        try {
          console.log('🔄 Starting PDF import from UI:', file.name, `(${Math.round(file.size / 1024)}KB)`);
          await pdfService.importPDF(file);
          console.log('✅ PDF import completed successfully');
          loadBooks(); // Refresh the book list
          alert(`تم استيراد الكتاب بنجاح: ${file.name}\nسيتم معالجته تلقائياً باستخدام OCR`);
        } catch (error) {
          console.error('❌ Error importing PDF:', error);
          const errorMessage = error instanceof Error ? error.message : String(error);
          alert(`فشل في استيراد الكتاب: ${file.name}\n\nتفاصيل الخطأ: ${errorMessage}\n\nنصائح:\n• تأكد من أن الملف ليس محمياً بكلمة مرور\n• جرب استخدام ملف أصغر حجماً\n• تأكد من أن الملف ليس تالفاً`);
        }
      } else {
        alert(`نوع الملف غير مدعوم: ${file.name}\nيرجى اختيار ملف PDF فقط`);
      }
    }
    
    // Reset the input
    event.target.value = '';
  };

  const testOCRFunctionality = async () => {
    try {
      console.log('🧪 Testing OCR functionality...');
      
      // Initialize OCR
      await tesseractOCR.initialize();
      
      // Create test canvas with Arabic text
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      
      if (ctx) {
        // White background
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Black text
        ctx.fillStyle = 'black';
        ctx.font = '28px Arial';
        ctx.textAlign = 'right';
        ctx.fillText('هذا اختبار للتعرف الضوئي على الحروف العربية', canvas.width - 30, 100);
        ctx.fillText('تقنية OCR للنصوص العربية', canvas.width - 30, 150);
        
        // Test OCR
        const result = await tesseractOCR.processImageCanvas(canvas);
        
        alert(`نتيجة اختبار OCR:\n\nالنص المستخرج: ${result.text}\n\nدقة التعرف: ${(result.confidence * 100).toFixed(1)}%\n\nوقت المعالجة: ${result.processingTime}ms`);
        
        console.log('✅ OCR test completed:', result);
      }
      
    } catch (error) {
      console.error('❌ OCR test failed:', error);
      alert('فشل في اختبار OCR. تحقق من وحدة التحكم للحصول على تفاصيل الخطأ.');
    }
  };

  const getStatusColor = (status: ProcessingStatus): string => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'processing':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'completed':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'error':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const filteredBooks = books.filter(book =>
    book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    book.author?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedBooks = [...filteredBooks].sort((a, b) => {
    switch (sortBy) {
      case 'title':
        return a.title.localeCompare(b.title);
      case 'status':
        return a.processingStatus.localeCompare(b.processingStatus);
      case 'addedDate':
      default:
        return new Date(b.addedDate).getTime() - new Date(a.addedDate).getTime();
    }
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header with improved gradient and typography */}
      <div className="bg-white/80 backdrop-blur-sm border-b border-white/20 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
                  مكتبتي
                </h1>
                <p className="text-sm text-gray-500">Arabic eBook Collection</p>
              </div>
            </div>

            {/* Action buttons with improved styling */}
            <div className="flex items-center space-x-3">
              <input
                type="file"
                accept=".pdf"
                multiple
                onChange={handleFileImport}
                className="hidden"
                id="file-upload"
              />
              <div className="relative group">
                <label
                  htmlFor="file-upload"
                  className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-lg hover:shadow-xl cursor-pointer"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  إضافة كتاب
                </label>
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                  ملفات PDF فقط • حد أقصى 3MB • سيتم معالجتها بـ OCR تلقائياً
                </div>
              </div>
              <button
                onClick={testOCRFunctionality}
                className="inline-flex items-center px-3 py-2 bg-gradient-to-r from-green-600 to-teal-600 text-white text-sm font-medium rounded-xl hover:from-green-700 hover:to-teal-700 transition-all duration-200 shadow-lg hover:shadow-xl"
              >
                🔍 اختبار OCR
              </button>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-white/80 rounded-lg transition-all duration-200"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>



      {/* Enhanced search and filters */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white/70 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg p-6 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
            {/* Search bar with improved styling */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="البحث في المكتبة..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 text-right"
                dir="rtl"
              />
            </div>

            {/* View controls with improved design */}
            <div className="flex items-center space-x-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'title' | 'addedDate' | 'status')}
                className="px-4 py-2 bg-white/80 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              >
                <option value="addedDate">تاريخ الإضافة</option>
                <option value="title">العنوان</option>
                <option value="status">الحالة</option>
              </select>
              
              <div className="flex bg-white/80 rounded-lg border border-gray-200 p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-md transition-all duration-200 ${
                    viewMode === 'grid'
                      ? 'bg-blue-100 text-blue-600 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-md transition-all duration-200 ${
                    viewMode === 'list'
                      ? 'bg-blue-100 text-blue-600 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Books display with improved layout */}
        {sortedBooks.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-32 h-32 mx-auto mb-6 bg-gradient-to-br from-blue-100 to-purple-100 rounded-3xl flex items-center justify-center shadow-lg">
              <BookOpen className="w-16 h-16 text-blue-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">المكتبة فارغة</h3>
            <p className="text-gray-500 mb-6">ابدأ بإضافة أول كتاب إلى مكتبتك</p>
            <label
              htmlFor="file-upload"
              className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-lg hover:shadow-xl cursor-pointer"
            >
              <Plus className="w-5 h-5 mr-2" />
              إضافة كتاب جديد
            </label>
          </div>
        ) : (
          <div className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
              : 'space-y-4'
          }>
            {sortedBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                viewMode={viewMode}
                onOpen={() => onOpenBook?.(book)}
                getStatusColor={getStatusColor}
                ocrProgress={ocrProgress.get(book.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Persistent Progress Bar (like Chrome's download bar) */}
      {(hasActiveProgress || ocrProgress.size > 0) && showProgressBar && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between py-3">
              <div className="flex items-center space-x-3 rtl:space-x-reverse flex-1">
                <div className="w-5 h-5 bg-blue-600 rounded-full flex items-center justify-center">
                  <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-gray-900">
                      معالجة OCR ({ocrProgress.size} كتاب)
                    </p>
                    <div className="text-xs text-gray-500">
                      {hasActiveProgress ? 'جارٍ المعالجة...' : 'مكتمل'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    {Array.from(ocrProgress.entries()).slice(0, 2).map(([bookId, progress]) => {
                      const book = books.find(b => b.id === bookId);
                      return book ? (
                        <div key={bookId} className="flex items-center space-x-2 rtl:space-x-reverse">
                          <span className="text-xs text-gray-600 flex-1 truncate">
                            {book.title}
                          </span>
                          <div className="flex items-center space-x-2 rtl:space-x-reverse">
                            <div className="w-20 bg-gray-200 rounded-full h-1.5">
                              <div 
                                className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
                                style={{ width: `${progress.percentage}%` }}
                              ></div>
                            </div>
                            <span className="text-xs text-gray-500 w-12 text-right">
                              {progress.percentage}%
                            </span>
                          </div>
                        </div>
                      ) : null;
                    })}
                    {ocrProgress.size > 2 && (
                      <div className="text-xs text-gray-500">
                        +{ocrProgress.size - 2} كتاب آخر...
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowProgressBar(false)}
                className="ml-4 p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                title="إخفاء شريط التقدم"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Show Progress Bar Button (when hidden and there's active progress) */}
      {(hasActiveProgress || ocrProgress.size > 0) && !showProgressBar && (
        <button
          onClick={() => setShowProgressBar(true)}
          className="fixed bottom-4 right-4 bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 transition-colors z-50"
          title="إظهار شريط التقدم"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </button>
      )}
    </div>
  );
};

interface BookCardProps {
  book: Book;
  viewMode: 'grid' | 'list';
  onOpen: () => void;
  getStatusColor: (status: ProcessingStatus) => string;
  ocrProgress?: { currentPage: number; totalPages: number; percentage: number; status: string };
}

const BookCard: React.FC<BookCardProps> = ({ book, viewMode, onOpen, getStatusColor, ocrProgress }) => {
  if (viewMode === 'list') {
    return (
      <div className="bg-white/70 backdrop-blur-sm rounded-xl border border-white/20 shadow-lg hover:shadow-xl transition-all duration-200 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4 rtl:space-x-reverse">
            <div className="w-16 h-20 bg-gradient-to-br from-blue-100 to-purple-100 rounded-lg flex items-center justify-center shadow-md">
              <BookOpen className="w-8 h-8 text-blue-400" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold text-gray-900 truncate">{book.title}</h3>
              {book.author && (
                <p className="text-sm text-gray-600 truncate">{book.author}</p>
              )}
              <p className="text-xs text-gray-500">
                {new Date(book.addedDate).toLocaleDateString('ar-EG')}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="flex flex-col items-end space-y-2">
              <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(book.processingStatus)}`}>
                {book.processingStatus === 'pending' && 'في الانتظار'}
                {book.processingStatus === 'processing' && 'جارٍ المعالجة'}
                {book.processingStatus === 'completed' && 'مكتمل'}
                {book.processingStatus === 'error' && 'خطأ'}
              </span>
              {ocrProgress && (
                <div className="w-32">
                  <div className="flex justify-between text-xs text-gray-600 mb-1">
                    <span>{ocrProgress.percentage}%</span>
                    <span>{ocrProgress.currentPage}/{ocrProgress.totalPages}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${ocrProgress.percentage}%` }}
                    ></div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 truncate">{ocrProgress.status}</p>
                </div>
              )}
            </div>
            <button
              onClick={onOpen}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-md hover:shadow-lg"
            >
              فتح
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-xl border border-white/20 shadow-lg hover:shadow-xl transition-all duration-200 hover:-translate-y-1 overflow-hidden">
      <div className="aspect-[3/4] bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center relative">
        <BookOpen className="w-16 h-16 text-blue-400" />
        <div className="absolute top-3 right-3">
          <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(book.processingStatus)}`}>
            {book.processingStatus === 'pending' && 'انتظار'}
            {book.processingStatus === 'processing' && 'معالجة'}
            {book.processingStatus === 'completed' && 'مكتمل'}
            {book.processingStatus === 'error' && 'خطأ'}
          </span>
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-gray-900 mb-1 line-clamp-2" title={book.title}>
          {book.title}
        </h3>
        {book.author && (
          <p className="text-sm text-gray-600 mb-2 line-clamp-1" title={book.author}>
            {book.author}
          </p>
        )}
        <p className="text-xs text-gray-500 mb-3">
          {new Date(book.addedDate).toLocaleDateString('ar-EG')}
        </p>
        {ocrProgress && (
          <div className="mb-3">
            <div className="flex justify-between text-xs text-gray-600 mb-1">
              <span>{ocrProgress.percentage}%</span>
              <span>{ocrProgress.currentPage}/{ocrProgress.totalPages}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${ocrProgress.percentage}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500 mt-1 truncate">{ocrProgress.status}</p>
          </div>
        )}
        <button
          onClick={onOpen}
          className="w-full px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-sm font-medium rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-md hover:shadow-lg"
        >
          فتح الكتاب
        </button>
      </div>
    </div>
  );
};

export default LibraryView;