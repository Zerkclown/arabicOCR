// OCR Workflow Test
import { databaseService } from './services/databaseFactory';
import { tesseractOCR } from './services/ocr';

export async function testOCRWorkflow() {
  console.log('🧪 Testing complete OCR workflow...');
  
  try {
    // Initialize services
    await databaseService.initialize();
    await tesseractOCR.initialize();
    
    console.log('✅ Services initialized');
    
    // Get initial book count
    const initialBooks = await databaseService.getBooks();
    console.log(`📚 Initial books: ${initialBooks.length}`);
    
    // Create a simple test canvas with Arabic text
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    
    if (ctx) {
      // Set white background
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw Arabic text
      ctx.fillStyle = 'black';
      ctx.font = '32px Arial';
      ctx.textAlign = 'right';
      ctx.fillText('هذا نص تجريبي للتعرف الضوئي على الحروف', canvas.width - 50, 100);
      ctx.fillText('تقنية التعرف على النصوص العربية', canvas.width - 50, 150);
      ctx.fillText('اختبار تحويل الصورة إلى نص', canvas.width - 50, 200);
      
      console.log('📝 Created test canvas with Arabic text');
      
      // Test OCR on the canvas
      const ocrResult = await tesseractOCR.processImageCanvas(canvas);
      
      console.log('🔍 OCR Results:');
      console.log(`   Text: ${ocrResult.text}`);
      console.log(`   Confidence: ${(ocrResult.confidence * 100).toFixed(1)}%`);
      console.log(`   Processing time: ${ocrResult.processingTime}ms`);
      
      if (ocrResult.text.includes('نص') || ocrResult.text.includes('تجريبي')) {
        console.log('✅ OCR successfully detected Arabic text!');
        return true;
      } else {
        console.log('⚠️  OCR detected text but may not be accurate for Arabic');
        console.log('   This could be due to font rendering or OCR model limitations');
        return false;
      }
    }
    
    return false;
  } catch (error) {
    console.error('❌ OCR workflow test failed:', error);
    return false;
  }
}

// Available for manual testing in browser console