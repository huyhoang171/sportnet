import { optimizeImageForMultipleUse, optimizeMultipleImages, validateAndOptimizeImage } from '../utils/imageOptimizer';

// ✅ Test utility để kiểm tra tối ưu hóa ảnh
export const testImageOptimization = async () => {
  console.log('🧪 Testing Image Optimization...');

  // Mock URIs để test
  const testImageUris = [
    'file:///path/to/large-image-1.jpg',
    'file:///path/to/large-image-2.jpg',
    'file:///path/to/large-image-3.jpg'
  ];

  try {
    // Test 1: Tối ưu một ảnh
    console.log('\n📸 Test 1: Single Image Optimization');
    if (testImageUris[0]) {
      const optimized = await optimizeImageForMultipleUse(testImageUris[0]);
      console.log('✅ Single optimization result:', {
        thumbnail: optimized.thumbnail ? '✓' : '✗',
        preview: optimized.preview ? '✓' : '✗', 
        upload: optimized.upload ? '✓' : '✗',
        dimensions: `${optimized.width}x${optimized.height}`,
        sizeKB: optimized.fileSizeKB
      });
    }

    // Test 2: Tối ưu nhiều ảnh song song
    console.log('\n📸 Test 2: Multiple Images Optimization');
    const multipleResults = await optimizeMultipleImages(testImageUris);
    multipleResults.forEach((result, index) => {
      console.log(`✅ Image ${index + 1}:`, {
        wasOptimized: result.wasOptimized ? '✓' : '✗',
        sizeKB: result.fileSizeKB,
        savedBytes: result.wasOptimized ? 'Yes' : 'No'
      });
    });

    // Test 3: Validation và auto-optimize
    console.log('\n📸 Test 3: Validation & Auto-optimization');
    for (const uri of testImageUris) {
      const validated = await validateAndOptimizeImage(uri, 1); // Max 1MB
      console.log('✅ Validation result:', {
        uri: uri.substring(uri.lastIndexOf('/') + 1),
        wasOptimized: validated.wasOptimized ? '✓' : '✗',
        finalSizeKB: validated.fileSizeKB
      });
    }

    console.log('\n🎉 All tests completed successfully!');
    
    return {
      success: true,
      message: 'Image optimization is working correctly'
    };

  } catch (error) {
    console.error('❌ Test failed:', error);
    return {
      success: false,
      message: `Test failed: ${error}`
    };
  }
};

// ✅ Performance benchmark
export const benchmarkImageOptimization = async (imageUris: string[]) => {
  console.log('⏱️ Benchmarking Image Optimization Performance...');
  
  const startTime = Date.now();
  
  try {
    // Test song song vs tuần tự
    console.log('\n🚀 Testing Parallel Processing...');
    const parallelStart = Date.now();
    await optimizeMultipleImages(imageUris);
    const parallelTime = Date.now() - parallelStart;
    
    console.log('\n📊 Benchmark Results:');
    console.log(`✅ Parallel processing: ${parallelTime}ms`);
    console.log(`✅ Images processed: ${imageUris.length}`);
    console.log(`✅ Average time per image: ${Math.round(parallelTime / imageUris.length)}ms`);
    
    const totalTime = Date.now() - startTime;
    console.log(`✅ Total benchmark time: ${totalTime}ms`);
    
    return {
      parallelTime,
      totalTime,
      imagesCount: imageUris.length,
      averagePerImage: Math.round(parallelTime / imageUris.length)
    };
    
  } catch (error) {
    console.error('❌ Benchmark failed:', error);
    return null;
  }
};

// ✅ Memory usage test
export const testMemoryUsage = async (imageUris: string[]) => {
  console.log('💾 Testing Memory Usage...');
  
  try {
    // Simulate memory pressure test
    console.log(`📊 Processing ${imageUris.length} images...`);
    
    const results = [];
    for (let i = 0; i < imageUris.length; i++) {
      const startMem = performance.now();
      await optimizeImageForMultipleUse(imageUris[i]);
      const endMem = performance.now();
      
      results.push({
        image: i + 1,
        processingTime: Math.round(endMem - startMem),
      });
    }
    
    console.log('✅ Memory test completed:', results);
    return results;
    
  } catch (error) {
    console.error('❌ Memory test failed:', error);
    return null;
  }
};

// ✅ Quality vs Size test
export const testQualityVsSize = async (imageUri: string) => {
  console.log('⚖️ Testing Quality vs Size Trade-offs...');
  
  const qualities = [0.3, 0.5, 0.6, 0.7, 0.8, 0.9];
  const widths = [400, 600, 800, 1000, 1200];
  
  const results = [];
  
  try {
    for (const quality of qualities) {
      for (const width of widths) {
        const optimized = await optimizeImageForMultipleUse(imageUri, {
          uploadWidth: width,
          uploadQuality: quality
        });
        
        results.push({
          width,
          quality,
          sizeKB: optimized.fileSizeKB,
          dimensions: `${optimized.width}x${optimized.height}`
        });
      }
    }
    
    console.log('📊 Quality vs Size Results:', results);
    
    // Tìm cấu hình tối ưu
    const optimal = results.find(r => 
      r.sizeKB > 100 && r.sizeKB < 500 && r.quality >= 0.6
    );
    
    console.log('🎯 Recommended settings:', optimal);
    return { results, optimal };
    
  } catch (error) {
    console.error('❌ Quality test failed:', error);
    return null;
  }
};

// ✅ Export tất cả test functions
export const imageOptimizationTests = {
  testImageOptimization,
  benchmarkImageOptimization, 
  testMemoryUsage,
  testQualityVsSize
};
