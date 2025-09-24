// Core data models and interfaces for the Arabic E-Reader application

export interface Book {
  id: string;
  title: string;
  author?: string;
  language: string;
  filePath: string;
  addedDate: Date;
  processingStatus: ProcessingStatus;
  totalPages: number;
  processedPages: number;
  fileSize: number;
  thumbnail?: string;
  metadata?: BookMetadata;
}

export interface BookMetadata {
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
  subject?: string;
  keywords?: string[];
  isbn?: string;
  publisher?: string;
  publishDate?: Date;
}

export interface ProcessedPage {
  bookId: string;
  pageNumber: number;
  ocrText: string;
  confidence: number;
  htmlContent: string;
  imagePath: string;
  boundingBoxes: BoundingBox[];
  processingDate: Date;
  processingDuration: number; // in milliseconds
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  text: string;
}

export interface ReadingState {
  bookId: string;
  currentPage: number;
  currentView: ViewType;
  scrollPosition: number;
  lastReadDate: Date;
  readingProgress: number; // percentage 0-100
  bookmarks: Bookmark[];
  bookSpecificSettings?: {
    typography: TypographySettings;
    layout: LayoutSettings;
    colors: ColorSettings;
  };
}

export interface Bookmark {
  id: string;
  bookId: string;
  pageNumber: number;
  position: number; // scroll position or text position
  title: string;
  note?: string;
  createdDate: Date;
  viewType: ViewType;
}

export interface TypographySettings {
  fontSize: number;
  fontFamily: string;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  lineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  textAlign: 'right' | 'left' | 'center' | 'justify';
}

export interface LayoutSettings {
  marginHorizontal: number;
  marginVertical: number;
  columnWidth: number;
  maxWidth: number;
  showPageNumbers: boolean;
  showProgress: boolean;
  paragraphSpacing: number;
}

export interface ColorSettings {
  textColor: string;
  backgroundColor: string;
  selectionColor: string;
  linkColor: string;
  highlightColors: string[];
}

export interface AppConfig {
  ocr: OCRConfig;
  display: DisplayConfig;
  processing: ProcessingConfig;
  library: LibraryConfig;
}

export interface OCRConfig {
  engine: 'tesseract' | 'azure' | 'aws' | 'paddleocr';
  language: string;
  preprocessingEnabled: boolean;
  confidenceThreshold: number;
  azureApiKey?: string;
  azureEndpoint?: string;
  awsAccessKey?: string;
  awsSecretKey?: string;
  awsRegion?: string;
}

export interface DisplayConfig {
  defaultView: ViewType;
  typography: TypographySettings;
  layout: LayoutSettings;
  colors: ColorSettings;
  theme: 'light' | 'dark' | 'sepia' | 'high-contrast' | 'custom';
  rightToLeft: boolean;
  customFonts: string[]; // Paths to user-installed fonts
  animationsEnabled: boolean;
}

export interface ProcessingConfig {
  maxConcurrentOCR: number;
  cacheSize: number; // in MB
  autoProcess: boolean;
  imagePreprocessing: ImagePreprocessingConfig;
  qualitySettings: QualitySettings;
}

export interface LibraryConfig {
  defaultImportPath: string;
  autoAddMetadata: boolean;
  createBackups: boolean;
  backupPath: string;
  maxRecentBooks: number;
}

export interface ImagePreprocessingConfig {
  enhanceContrast: boolean;
  removeNoise: boolean;
  correctSkew: boolean;
  binarize: boolean;
  sharpen: boolean;
  contrastLevel: number; // -100 to 100
  brightnessLevel: number; // -100 to 100
}

export interface QualitySettings {
  imageResolution: number; // DPI for PDF to image conversion
  compressionLevel: number; // 0-100
  colorMode: 'grayscale' | 'color' | 'blackwhite';
}

// Enums and Union Types
export type ProcessingStatus = 
  | 'pending' 
  | 'processing' 
  | 'completed' 
  | 'error' 
  | 'paused';

export type ViewType = 'pdf' | 'text' | 'dual';

export type TextAlignment = 'right' | 'left' | 'center' | 'justify';

export type ReadingMode = 'light' | 'dark' | 'sepia' | 'high-contrast';

// OCR and Processing Interfaces
export interface OCRResult {
  text: string;
  confidence: number;
  boundingBoxes: BoundingBox[];
  words: WordInfo[];
  processingTime: number;
}

export interface WordInfo {
  text: string;
  confidence: number;
  boundingBox: BoundingBox;
  fontSize: number;
  fontName?: string;
  bold: boolean;
  italic: boolean;
}

export interface OCREngine {
  processImage(image: Buffer, options: OCROptions): Promise<OCRResult>;
  getLanguages(): string[];
  setLanguage(language: string): void;
  isAvailable(): Promise<boolean>;
}

export interface OCROptions {
  language: string;
  psm?: number; // Page segmentation mode
  oem?: number; // OCR engine mode
  dpi?: number;
  preprocessingEnabled?: boolean;
}

// Font and Typography Interfaces
export interface FontInfo {
  family: string;
  displayName: string;
  variants: FontVariant[];
  language: 'arabic' | 'latin' | 'mixed';
  source: 'system' | 'web' | 'custom';
  previewUrl?: string;
  filePath?: string;
}

export interface FontVariant {
  weight: number;
  style: 'normal' | 'italic';
  available: boolean;
  displayName: string;
}

export interface TypographyPreset {
  id: string;
  name: string;
  description: string;
  settings: TypographySettings;
  category: 'reading' | 'accessibility' | 'academic' | 'custom';
  isBuiltIn: boolean;
  createdDate: Date;
}

// PDF Processing Interfaces
export interface PDFProcessor {
  extractPages(pdfPath: string): Promise<PageImage[]>;
  extractMetadata(pdfPath: string): Promise<BookMetadata>;
  getPageCount(pdfPath: string): Promise<number>;
  extractText(pdfPath: string, pageNumber?: number): Promise<string>;
}

export interface PageImage {
  pageNumber: number;
  imageBuffer: Buffer;
  width: number;
  height: number;
  dpi: number;
}

export interface ImagePreprocessor {
  enhanceContrast(image: Buffer): Promise<Buffer>;
  removeNoise(image: Buffer): Promise<Buffer>;
  correctSkew(image: Buffer): Promise<Buffer>;
  binarize(image: Buffer): Promise<Buffer>;
  sharpen(image: Buffer): Promise<Buffer>;
  resize(image: Buffer, width: number, height: number): Promise<Buffer>;
}

// Text Processing Interfaces
export interface TextProcessor {
  correctArabicText(text: string): Promise<string>;
  detectStructure(text: string): Promise<DocumentStructure>;
  formatHTML(text: string, structure: DocumentStructure): Promise<string>;
  extractParagraphs(text: string): string[];
  normalizeArabic(text: string): string;
}

export interface DocumentStructure {
  title?: string;
  chapters: Chapter[];
  paragraphs: Paragraph[];
  pageBreaks: number[];
  footnotes: Footnote[];
}

export interface Chapter {
  title: string;
  startPage: number;
  endPage: number;
  level: number; // heading level
}

export interface Paragraph {
  text: string;
  pageNumber: number;
  type: 'normal' | 'heading' | 'quote' | 'footnote';
  level?: number;
}

export interface Footnote {
  id: string;
  text: string;
  pageNumber: number;
  referencePageNumber: number;
}

// View Synchronization Interfaces
export interface ViewSynchronizer {
  mapPDFPageToTextSection(pdfPage: number, textHTML: string): TextSection;
  syncScrollPosition(sourceView: ViewType, position: number): void;
  highlightCorrespondingText(pdfSelection: BoundingBox): void;
  getCurrentSyncPosition(): SyncPosition;
}

export interface TextSection {
  startPosition: number;
  endPosition: number;
  content: string;
  pageNumber: number;
}

export interface SyncPosition {
  pdfPage: number;
  textPosition: number;
  scrollPosition: number;
  viewType: ViewType;
}

export interface ViewPosition {
  page?: number;
  scrollTop?: number;
  elementId?: string;
  textPosition?: number;
}

// UI Component Interfaces
export interface LibraryViewState {
  books: Book[];
  selectedBook?: Book;
  sortBy: 'title' | 'author' | 'dateAdded' | 'progress';
  sortOrder: 'asc' | 'desc';
  filterBy: ProcessingStatus | 'all';
  searchQuery: string;
  viewMode: 'grid' | 'list';
}

export interface ReadingViewState {
  book: Book;
  currentView: ViewType;
  currentPage: number;
  totalPages: number;
  loading: boolean;
  error?: string;
  syncEnabled: boolean;
  sidebarOpen: boolean;
  typographyPanelOpen: boolean;
}

// Error Interfaces
export interface AppError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  timestamp: Date;
  context?: string;
}

export interface ProcessingError extends AppError {
  bookId: string;
  pageNumber?: number;
  step: 'pdf-extraction' | 'preprocessing' | 'ocr' | 'text-processing';
}

// Search and Navigation Interfaces
export interface SearchResult {
  bookId: string;
  pageNumber: number;
  context: string;
  highlightStart: number;
  highlightEnd: number;
  relevanceScore: number;
}

export interface SearchQuery {
  query: string;
  bookId?: string;
  matchCase: boolean;
  wholeWords: boolean;
  useRegex: boolean;
}

// Export/Import Interfaces
export interface ExportOptions {
  format: 'html' | 'text' | 'epub' | 'pdf';
  includeImages: boolean;
  includeMetadata: boolean;
  pageRange?: {
    start: number;
    end: number;
  };
}

export interface ImportOptions {
  autoProcess: boolean;
  extractMetadata: boolean;
  createThumbnail: boolean;
  processPages?: number[]; // specific pages to process
}