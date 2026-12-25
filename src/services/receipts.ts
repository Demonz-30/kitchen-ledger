import { registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import type { Transaction } from '../types';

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

export function getTransactionReceiptRefs(
  transaction: Pick<Transaction, 'photo' | 'photos'>
): string[] {
  const refs = transaction.photos?.length
    ? transaction.photos
    : transaction.photo
      ? [transaction.photo]
      : [];
  return Array.from(new Set(refs.filter(Boolean)));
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

/** Deletes a native receipt only when no other/current record still references it. */
export async function deleteReceiptIfUnused(ref: string, refsStillInUse: string[]): Promise<void> {
  if (!ref.startsWith('native:')) return;
  if (refsStillInUse.includes(ref)) return;
  try {
    await Filesystem.deleteFile({ path: ref.slice(7), directory: Directory.Data });
  } catch {
    // Ignore missing file
  }
}

const MAX_RECEIPT_DIMENSION = 1600;

export async function normalizeReceiptImage(value: string): Promise<string> {
  if (!value || typeof window === 'undefined' || typeof document === 'undefined') return value;
  return new Promise<string>((resolve) => {
    const image = new Image();
    image.onload = () => {
      const width = image.naturalWidth || 0;
      const height = image.naturalHeight || 0;
      if (width < 1 || height < 1) {
        resolve(value);
        return;
      }
      const scale = Math.min(1, MAX_RECEIPT_DIMENSION / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        resolve(value);
        return;
      }
      const isPng = value.startsWith('data:image/png');
      if (!isPng) {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.88));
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
