-- Arabic E-Reader Database Schema
-- SQLite database for storing books, pages, settings, and reading state

-- Books table - stores book metadata and processing status
CREATE TABLE IF NOT EXISTS books (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT,
    language TEXT NOT NULL DEFAULT 'arabic',
    file_path TEXT NOT NULL UNIQUE,
    added_date INTEGER NOT NULL, -- Unix timestamp
    processing_status TEXT NOT NULL DEFAULT 'pending', -- pending, processing, completed, error, paused
    total_pages INTEGER NOT NULL DEFAULT 0,
    processed_pages INTEGER NOT NULL DEFAULT 0,
    file_size INTEGER NOT NULL DEFAULT 0,
    thumbnail TEXT, -- Base64 encoded thumbnail or file path
    
    -- Metadata fields
    creator TEXT,
    producer TEXT,
    creation_date INTEGER, -- Unix timestamp
    modification_date INTEGER, -- Unix timestamp
    subject TEXT,
    keywords TEXT, -- JSON array of keywords
    isbn TEXT,
    publisher TEXT,
    publish_date INTEGER, -- Unix timestamp
    
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Processed pages table - stores OCR results and HTML content
CREATE TABLE IF NOT EXISTS processed_pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id TEXT NOT NULL,
    page_number INTEGER NOT NULL,
    ocr_text TEXT NOT NULL,
    confidence REAL NOT NULL DEFAULT 0.0,
    html_content TEXT NOT NULL,
    image_path TEXT,
    bounding_boxes TEXT, -- JSON array of bounding boxes
    processing_date INTEGER NOT NULL DEFAULT (unixepoch()),
    processing_duration INTEGER NOT NULL DEFAULT 0, -- in milliseconds
    
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
    UNIQUE(book_id, page_number)
);

-- Reading state table - tracks user's reading progress and position
CREATE TABLE IF NOT EXISTS reading_states (
    book_id TEXT PRIMARY KEY,
    current_page INTEGER NOT NULL DEFAULT 1,
    current_view TEXT NOT NULL DEFAULT 'text', -- pdf, text, dual
    scroll_position REAL NOT NULL DEFAULT 0.0,
    last_read_date INTEGER NOT NULL DEFAULT (unixepoch()),
    reading_progress REAL NOT NULL DEFAULT 0.0, -- percentage 0-100
    
    -- Book-specific typography settings (JSON)
    typography_settings TEXT,
    layout_settings TEXT,
    color_settings TEXT,
    
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- Bookmarks table - stores user bookmarks and notes
CREATE TABLE IF NOT EXISTS bookmarks (
    id TEXT PRIMARY KEY,
    book_id TEXT NOT NULL,
    page_number INTEGER NOT NULL,
    position REAL NOT NULL, -- scroll position or text position
    title TEXT NOT NULL,
    note TEXT,
    created_date INTEGER NOT NULL DEFAULT (unixepoch()),
    view_type TEXT NOT NULL DEFAULT 'text', -- pdf, text, dual
    
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- Typography presets table - stores user-defined and built-in typography presets
CREATE TABLE IF NOT EXISTS typography_presets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    settings TEXT NOT NULL, -- JSON typography settings
    category TEXT NOT NULL DEFAULT 'custom', -- reading, accessibility, academic, custom
    is_built_in INTEGER NOT NULL DEFAULT 0, -- 0 = false, 1 = true
    created_date INTEGER NOT NULL DEFAULT (unixepoch())
);

-- App configuration table - stores application settings
CREATE TABLE IF NOT EXISTS app_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL, -- JSON value
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Search index table - for full-text search across processed text
CREATE TABLE IF NOT EXISTS search_index (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id TEXT NOT NULL,
    page_number INTEGER NOT NULL,
    content TEXT NOT NULL,
    content_fts TEXT, -- Preprocessed content for FTS
    
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- Processing queue table - manages OCR processing jobs
CREATE TABLE IF NOT EXISTS processing_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id TEXT NOT NULL,
    page_number INTEGER,
    priority INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'queued', -- queued, processing, completed, failed
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    started_at INTEGER,
    completed_at INTEGER,
    error_message TEXT,
    retry_count INTEGER NOT NULL DEFAULT 0,
    
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- Error logs table - stores processing and application errors
CREATE TABLE IF NOT EXISTS error_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    error_code TEXT NOT NULL,
    message TEXT NOT NULL,
    details TEXT, -- JSON details
    context TEXT,
    book_id TEXT,
    page_number INTEGER,
    timestamp INTEGER NOT NULL DEFAULT (unixepoch()),
    
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE SET NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_books_status ON books(processing_status);
CREATE INDEX IF NOT EXISTS idx_books_added_date ON books(added_date);
CREATE INDEX IF NOT EXISTS idx_books_language ON books(language);

CREATE INDEX IF NOT EXISTS idx_processed_pages_book_id ON processed_pages(book_id);
CREATE INDEX IF NOT EXISTS idx_processed_pages_page_number ON processed_pages(book_id, page_number);

CREATE INDEX IF NOT EXISTS idx_bookmarks_book_id ON bookmarks(book_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_page ON bookmarks(book_id, page_number);

CREATE INDEX IF NOT EXISTS idx_search_book_id ON search_index(book_id);
CREATE INDEX IF NOT EXISTS idx_search_page ON search_index(book_id, page_number);

CREATE INDEX IF NOT EXISTS idx_processing_queue_status ON processing_queue(status);
CREATE INDEX IF NOT EXISTS idx_processing_queue_priority ON processing_queue(priority DESC);

CREATE INDEX IF NOT EXISTS idx_error_logs_timestamp ON error_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_error_logs_book_id ON error_logs(book_id);

-- Create FTS virtual table for full-text search
CREATE VIRTUAL TABLE IF NOT EXISTS fts_content USING fts5(
    book_id UNINDEXED,
    page_number UNINDEXED,
    content,
    content='search_index',
    content_rowid='id'
);

-- Triggers to keep FTS table in sync
CREATE TRIGGER IF NOT EXISTS fts_content_insert AFTER INSERT ON search_index BEGIN
    INSERT INTO fts_content(rowid, book_id, page_number, content) 
    VALUES (new.id, new.book_id, new.page_number, new.content_fts);
END;

CREATE TRIGGER IF NOT EXISTS fts_content_delete AFTER DELETE ON search_index BEGIN
    DELETE FROM fts_content WHERE rowid = old.id;
END;

CREATE TRIGGER IF NOT EXISTS fts_content_update AFTER UPDATE ON search_index BEGIN
    DELETE FROM fts_content WHERE rowid = old.id;
    INSERT INTO fts_content(rowid, book_id, page_number, content) 
    VALUES (new.id, new.book_id, new.page_number, new.content_fts);
END;

-- Insert default typography presets
INSERT OR IGNORE INTO typography_presets (id, name, description, settings, category, is_built_in) VALUES
('preset_academic', 'Academic Reading', 'Optimized for academic texts with larger margins and serif fonts', 
 '{"fontSize":16,"fontFamily":"Noto Naskh Arabic","fontWeight":400,"fontStyle":"normal","lineHeight":1.8,"letterSpacing":0,"wordSpacing":0,"textAlign":"right"}', 
 'academic', 1),

('preset_casual', 'Casual Reading', 'Comfortable settings for everyday reading', 
 '{"fontSize":14,"fontFamily":"Cairo","fontWeight":400,"fontStyle":"normal","lineHeight":1.6,"letterSpacing":0,"wordSpacing":0,"textAlign":"right"}', 
 'reading', 1),

('preset_large_print', 'Large Print', 'Accessibility-focused with larger text and high contrast', 
 '{"fontSize":24,"fontFamily":"Cairo","fontWeight":500,"fontStyle":"normal","lineHeight":2.0,"letterSpacing":0.02,"wordSpacing":0.1,"textAlign":"right"}', 
 'accessibility', 1),

('preset_classical', 'Classical Arabic', 'Traditional calligraphic style for classical texts', 
 '{"fontSize":18,"fontFamily":"Amiri","fontWeight":400,"fontStyle":"normal","lineHeight":2.2,"letterSpacing":0,"wordSpacing":0,"textAlign":"right"}', 
 'reading', 1),

('preset_modern', 'Modern Minimal', 'Clean, contemporary look with sans-serif fonts', 
 '{"fontSize":15,"fontFamily":"IBM Plex Sans Arabic","fontWeight":400,"fontStyle":"normal","lineHeight":1.7,"letterSpacing":0,"wordSpacing":0,"textAlign":"right"}', 
 'reading', 1);

-- Insert default app configuration
INSERT OR IGNORE INTO app_config (key, value) VALUES
('ocr_config', '{"engine":"tesseract","language":"ara","preprocessingEnabled":true,"confidenceThreshold":70}'),
('display_config', '{"defaultView":"text","theme":"light","rightToLeft":true,"animationsEnabled":true}'),
('processing_config', '{"maxConcurrentOCR":2,"cacheSize":500,"autoProcess":true}'),
('library_config', '{"autoAddMetadata":true,"createBackups":true,"maxRecentBooks":10}');

-- Update timestamp triggers
CREATE TRIGGER IF NOT EXISTS update_books_timestamp 
    AFTER UPDATE ON books 
    FOR EACH ROW 
    WHEN NEW.updated_at = OLD.updated_at
BEGIN 
    UPDATE books SET updated_at = unixepoch() WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_config_timestamp 
    AFTER UPDATE ON app_config 
    FOR EACH ROW 
BEGIN 
    UPDATE app_config SET updated_at = unixepoch() WHERE key = NEW.key;
END;