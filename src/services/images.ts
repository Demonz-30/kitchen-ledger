const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const DEFAULT_MAX_DIMENSION = 1600;
const DEFAULT_MAX_OUTPUT_BYTES = 1.5 * 1024 * 1024;

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(file: File): ImageValidationResult {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { valid: false, error: 'Format harus PNG, JPG, atau WebP.' };
  }
  if (file.size > MAX_SIZE_BYTES) {
    return { valid: false, error: 'Ukuran gambar maksimal 2 MB.' };
  }
  if (file.size === 0) {
    return { valid: false, error: 'File gambar kosong.' };
  }
  return { valid: true };
}

export function hasValidImageSignature(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;
  if (mime === 'image/png') {
    return (
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
    );
  }
  if (mime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    );
  }
  return false;
}

export async function readImageAsDataUrl(file: File): Promise<string> {
  const check = validateImageFile(file);
  if (!check.valid) throw new Error(check.error);
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!hasValidImageSignature(header, file.type)) {
    throw new Error('Isi file bukan gambar PNG, JPG, atau WebP yang valid.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export interface OptimizeImageOptions {
  maxDimension?: number;
  quality?: number;
  maxOutputBytes?: number;
}

/**
 * Validates an image, then downscales/re-encodes it when the browser supports
 * createImageBitmap. Falls back safely to the validated original data URL.
 */
export async function optimizeImageFile(
  file: File,
  options: OptimizeImageOptions = {}
): Promise<string> {
  const original = await readImageAsDataUrl(file);
  if (
    typeof createImageBitmap !== 'function' ||
    typeof document === 'undefined' ||
    typeof HTMLCanvasElement === 'undefined'
  ) {
    return original;
  }

  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const maxOutputBytes = options.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES;
  let bitmap: ImageBitmap | null = null;

  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return original;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);

    let quality = options.quality ?? 0.82;
    let result = canvas.toDataURL('image/jpeg', quality);
    while (result.length * 0.75 > maxOutputBytes && quality > 0.45) {
      quality = Math.max(0.4, quality - 0.1);
      result = canvas.toDataURL('image/jpeg', quality);
    }
    if (!result.startsWith('data:image/jpeg;base64,')) return original;
    return result.length < original.length ? result : original;
  } catch {
    return original;
  } finally {
    bitmap?.close();
  }
}
