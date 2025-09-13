// Test script để kiểm tra iCloud image handler
import { ensureImageDownloaded, needsICloudDownload } from './iCloudImageHandler';

// Test các URI khác nhau
const testUris = [
  'ph://CC95F08C-88C3-4012-9D6D-64A413D254B3/L0/001', // Photos framework URI
  'file:///var/mobile/Media/DCIM/100APPLE/IMG_0001.JPG', // Local file
  'content://media/external/images/media/12345', // Android content URI
  'assets-library://asset/asset.JPG?id=123&ext=JPG' // Legacy assets library
];

async function testICloudHandling() {
  console.log('🧪 Testing iCloud image handling...');
  
  for (const uri of testUris) {
    console.log(`\n📱 Testing URI: ${uri}`);
    console.log(`🔍 Needs iCloud download: ${needsICloudDownload(uri)}`);
    
    if (needsICloudDownload(uri)) {
      try {
        console.log('⏳ Starting download...');
        const downloadedUri = await ensureImageDownloaded(uri, (progress) => {
          console.log(`📥 Progress: ${(progress * 100).toFixed(1)}%`);
        });
        console.log(`✅ Downloaded URI: ${downloadedUri}`);
      } catch (error) {
        console.error(`❌ Download failed: ${error.message}`);
      }
    }
  }
}

// Uncomment to run test
// testICloudHandling();

export { testICloudHandling };
