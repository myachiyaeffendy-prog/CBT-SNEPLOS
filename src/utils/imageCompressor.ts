export interface CompressedImageResult {
  dataUrl: string;
  originalSizeKb: number;
  compressedSizeKb: number;
  width: number;
  height: number;
}

/**
 * Mengompres gambar JPG/PNG/WebP di sisi klien sebelum disimpan/diunggah
 * agar bandwidth jaringan sekolah hemat dan dapat dimuat cepat oleh 100-500+ siswa.
 */
export async function compressQuestionImage(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number } = {}
): Promise<CompressedImageResult> {
  const { maxWidth = 960, maxHeight = 720, quality = 0.78 } = options;

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Format gambar harus JPG, PNG, atau WebP.');
  }

  const originalSizeKb = Math.max(1, Math.round(file.size / 1024));

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('File gambar tidak valid atau rusak.'));
    image.src = dataUrl;
  });

  let targetWidth = img.width;
  let targetHeight = img.height;

  if (targetWidth > maxWidth || targetHeight > maxHeight) {
    const ratio = Math.min(maxWidth / targetWidth, maxHeight / targetHeight);
    targetWidth = Math.round(targetWidth * ratio);
    targetHeight = Math.round(targetHeight * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan kanvas gambar.');
  }

  // Isi latar putih agar gambar PNG transparan tetap tajam terbaca saat ujian
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let compressedDataUrl = canvas.toDataURL('image/webp', quality);
  if (!compressedDataUrl.startsWith('data:image/webp')) {
    compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  const compressedBytes = Math.round((compressedDataUrl.length * 3) / 4);
  const compressedSizeKb = Math.max(1, Math.round(compressedBytes / 1024));

  return {
    dataUrl: compressedDataUrl,
    originalSizeKb,
    compressedSizeKb,
    width: targetWidth,
    height: targetHeight,
  };
}
