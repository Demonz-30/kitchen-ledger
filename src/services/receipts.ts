import { registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';

export type PdfSaverPluginType = {
  savePdf(options: { fileName: string; data: string }): Promise<{ path: string }>;
};

export const PdfSaver = registerPlugin<PdfSaverPluginType>('PdfSaver');

export function receiptPath(txId: string, index = 0, extension = 'jpg'): string {
  return `receipts/${txId}-${index}.${extension}`;
}

export function imageExtension(value: string): string {
  const match = value.match(/^data:image\/([^;,]+)/i);
  const type = (match?.[1] || 'jpeg').toLowerCase();
  return type === 'png' ? 'png' : type === 'webp' ? 'webp' : 'jpg';
}

export function imageMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export async function persistReceipt(value: string, txId: string, index = 0): Promise<string> {
  if (!value.startsWith('data:')) return value;
  const comma = value.indexOf(',');
  if (comma < 0) return value;
  try {
    const path = receiptPath(txId, index, imageExtension(value));
    await Filesystem.writeFile({
      path,
      data: value.slice(comma + 1),
      directory: Directory.Data,
      recursive: true,
    });
    return `native:${path}`;
  } catch {
    return value;
  }
}

export async function readReceipt(value: string): Promise<string> {
  if (!value?.startsWith('native:')) return value;
  try {
    const path = value.slice(7);
    const res = await Filesystem.readFile({ path, directory: Directory.Data });
    return `data:${imageMime(path)};base64,${typeof res.data === 'string' ? res.data : ''}`;
  } catch {
    return '';
  }
}

export async function deleteReceiptIfUnused(ref: string, allUsedRefs: string[]): Promise<void> {
  if (!ref.startsWith('native:')) return;
  if (allUsedRefs.filter((x) => x === ref).length > 1) return;
  try {
    await Filesystem.deleteFile({ path: ref.slice(7), directory: Directory.Data });
  } catch {
    // Ignore missing file
  }
}

export async function normalizeReceiptImage(value: string): Promise<string> {
  if (!value || typeof window === 'undefined') return value;
  return new Promise<string>((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) {
        resolve(value);
        return;
      }
      context.drawImage(image, 0, 0);
      resolve(
        canvas.toDataURL(value.startsWith('data:image/png') ? 'image/png' : 'image/jpeg', 0.92)
      );
    };
    image.onerror = () => resolve(value);
    image.src = value;
  });
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
