import { Capacitor } from '@capacitor/core';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type { KitchenDatabase, Transaction } from '../types';
import { CURRENT_SCHEMA_VERSION } from '../db/defaults';
import { migrateDatabase } from '../db/migrations';
import { calculateFinancialSummary, getTransactionReimbursed } from './finance';
import { getIngredientStock, getIngredientValuation } from './inventory';
import {
  PdfSaver,
  arrayBufferToBase64,
  imageExtension,
  imageMime,
  normalizeReceiptImage,
  persistReceipt,
  readReceipt,
} from './receipts';
import { analyzeRecipeCost } from './recipes';
import { formatQuantity, localDateISO, rupiah, unitLabel } from './units';

export function resolvePeriodRange(
  period: string,
  customFrom = '',
  customTo = ''
): { from: string; to: string } {
  const today = localDateISO();
  if (period === 'Harian') return { from: today, to: today };
  if (period === 'Mingguan') {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return { from: localDateISO(d), to: today };
  }
  if (period === 'Bulanan') return { from: `${today.slice(0, 8)}01`, to: today };
  if (period === 'Rentang') return { from: customFrom, to: customTo || today };
  return { from: '', to: today };
}

export function exportExcelReport(db: KitchenDatabase): string {
  const wb = XLSX.utils.book_new();
  const fin = calculateFinancialSummary(db);

  const summary = [
    { Metrik: 'Total Pemasukan', Nilai: fin.totalIncome },
    { Metrik: 'Total Pengeluaran Kas', Nilai: fin.totalExpenseCash },
    { Metrik: 'Pembelian Bahan (Aset)', Nilai: fin.inventoryPurchases },
    { Metrik: 'Biaya Operasional (OpEx)', Nilai: fin.operatingExpenses },
    { Metrik: 'HPP / COGS (FIFO)', Nilai: fin.cogs },
    { Metrik: 'Biaya Waste', Nilai: fin.wasteCost },
    { Metrik: 'Laba Bersih (Tanpa Double Count)', Nilai: fin.netProfit },
    { Metrik: 'Saldo Kas', Nilai: fin.cashBalance },
    { Metrik: 'Nilai Persediaan Saat Ini', Nilai: fin.inventoryValuation },
    { Metrik: 'Talangan Pribadi', Nilai: fin.personalTotal },
    { Metrik: 'Belum Diganti', Nilai: fin.outstandingTotal },
    { Metrik: 'Sudah Diganti', Nilai: fin.reimbursedTotal },
  ];

  const incomes = db.transactions
    .filter((t) => t.type === 'income')
    .map((t) => ({
      Tanggal: t.date,
      Sumber: t.source || '',
      Nominal: t.amount,
      Keterangan: t.note,
    }));

  const expenses = db.transactions
    .filter((t) => t.type === 'expense')
    .map((t) => {
      const paid = getTransactionReimbursed(t);
      const personal = t.personalAmount || 0;
      return {
        Tanggal: t.date,
        Toko: t.store || '',
        Kategori: t.category || '',
        WaktuMakan: t.meal || 'Umum',
        PembelianStok: t.isInventoryPurchase ? 'Ya' : 'Tidak',
        SumberDana: t.funding || 'Ustadz',
        Total: t.amount,
        DanaUstadz: t.amount - personal,
        DanaPribadi: personal,
        StatusTalangan:
          personal === 0
            ? '-'
            : paid >= personal
              ? 'Sudah Diganti'
              : paid > 0
                ? 'Diganti Sebagian'
                : 'Belum Diganti',
        Keterangan: t.note,
      };
    });

  const inventorySheet = db.ingredients.map((ing) => ({
    Nama: ing.name,
    Kategori: ing.category,
    Satuan: ing.unit,
    StokSaatIni: getIngredientStock(db.batches, ing.id),
    MinStok: ing.minStock,
    NilaiFIFO: getIngredientValuation(db.batches, ing.id),
    Barcode: ing.barcode || '',
  }));

  const recipeSheet = db.recipes.map((r) => {
    const analysis = analyzeRecipeCost(r, db.ingredients, db.batches);
    return {
      Resep: r.name,
      Kategori: r.category,
      Porsi: r.portions,
      HPPPerPorsi: Math.round(analysis.costPerPortion),
      HargaJual: r.sellingPrice,
      MarginPct: analysis.currentMarginPct,
      RekomendasiHarga: analysis.recommendedPrice,
    };
  });

  const productionSheet = db.productions.map((p) => {
    const recipe = db.recipes.find((r) => r.id === p.recipeId);
    return {
      Tanggal: p.scheduledDate,
      Resep: recipe?.name || p.recipeId,
      WaktuMakan: p.meal,
      Status: p.status,
      RencanaPorsi: p.plannedPortions,
      AktualPorsi: p.actualPortions,
      SisaPorsi: p.leftoverPortions,
      WastePorsi: p.wastePortions,
      BiayaBahanFIFO: Math.round(p.consumedCost),
    };
  });

  const safetySheet = db.temperatureLogs.map((t) => ({
    Waktu: t.timestamp,
    Peralatan: t.equipmentName,
    Zona: t.zone,
    SuhuC: t.temperatureC,
    Aman: t.inRange ? 'Ya' : 'Tidak',
    Petugas: t.recordedBy,
  }));

  const sheets: Array<[Record<string, unknown>[], string]> = [
    [summary, 'Ringkasan'],
    [incomes, 'Pemasukan'],
    [expenses, 'Pengeluaran'],
    [inventorySheet, 'Inventaris'],
    [recipeSheet, 'Resep & Margin'],
    [productionSheet, 'Produksi'],
    [safetySheet, 'Keamanan Pangan'],
  ];

  for (const [rows, name] of sheets) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);
  }

  const fileName = `Kitchen-Ledger-${localDateISO()}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export async function exportPdfReport(
  db: KitchenDatabase,
  period = 'Semua',
  customFrom = '',
  customTo = ''
): Promise<{ fileName: string; path?: string }> {
  const { from, to } = resolvePeriodRange(period, customFrom, customTo);
  const fin = calculateFinancialSummary(db, { from: from || undefined, to: to || undefined });
  const transactions = db.transactions.filter(
    (t) => t.type === 'expense' && (!from || t.date >= from) && (!to || t.date <= to)
  );

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
  const W = 297;
  const left = 15;
  const right = W - 15;
  const footerY = 195;
  const mainBottom = 184;
  const dividerX = 187;
  const leftW = 163;
  const rightX = 194;
  const rightW = right - rightX;

  const money = (n: number) => rupiah(n).replace(/\u00a0/g, ' ');
  const setFont = (size = 8, weight: 'normal' | 'bold' = 'normal', color = 25) => {
    doc.setFont('helvetica', weight);
    doc.setFontSize(size);
    doc.setTextColor(color, color, color);
  };
  const drawText = (
    val: string,
    x: number,
    y: number,
    size = 8,
    weight: 'normal' | 'bold' = 'normal',
    opts?: { align?: 'left' | 'center' | 'right' }
  ) => {
    setFont(size, weight);
    doc.text(val, x, y, opts);
  };
  const drawLine = (x1: number, y1: number, x2: number, y2: number, w = 0.25, color = 190) => {
    doc.setLineWidth(w);
    doc.setDrawColor(color, color, color);
    doc.line(x1, y1, x2, y2);
  };
  const drawFill = (x: number, y: number, w: number, h: number, color = 246) => {
    doc.setFillColor(color, color, color);
    doc.rect(x, y, w, h, 'F');
  };

  const pageHeader = (subtitle = 'LAPORAN OPERASIONAL & KEUANGAN DAPUR') => {
    drawText('KITCHEN LEDGER', left, 15, 15, 'bold');
    drawText(subtitle, left, 21, 8.5, 'normal');
    drawLine(left, 27, right, 27, 0.45, 25);
  };

  const footer = () => {
    drawLine(left, footerY - 6, right, footerY - 6, 0.25, 190);
    drawText('Dicatat menggunakan Kitchen Ledger', left, footerY, 7.5);
    drawText(`Periode: ${from || 'awal'} s/d ${to || 'akhir'}`, right, footerY, 7.5, 'normal', {
      align: 'right',
    });
    drawText(
      `Halaman ${doc.getCurrentPageInfo().pageNumber} / ${doc.getNumberOfPages()}`,
      right,
      footerY + 4,
      7.5,
      'normal',
      { align: 'right' }
    );
  };

  // Page 1: Executive Financial & Operations Summary
  pageHeader();
  let y = 36;
  drawText(`RINGKASAN KEUANGAN (${period.toUpperCase()})`, left, y, 10, 'bold');
  y += 7;
  const rows: Array<[string, string]> = [
    ['Total Pemasukan', money(fin.totalIncome)],
    ['Total Pengeluaran Kas', money(fin.totalExpenseCash)],
    ['HPP / COGS (Konsumsi FIFO)', money(fin.cogs)],
    ['Biaya Operasional (Non-Stok)', money(fin.operatingExpenses)],
    ['Biaya Waste', money(fin.wasteCost)],
    ['Laba Bersih (Akurat, Tanpa Double-Count)', money(fin.netProfit)],
    ['Saldo Kas Akhir', money(fin.cashBalance)],
    ['Nilai Persediaan Gudang (FIFO)', money(fin.inventoryValuation)],
    ['Talangan Pribadi Belum Diganti', money(fin.outstandingTotal)],
  ];
  for (const [label, val] of rows) {
    drawFill(left, y - 4, 130, 7, 246);
    drawText(label, left + 3, y, 8.5, 'normal');
    drawText(val, left + 127, y, 8.5, 'bold', { align: 'right' });
    y += 8;
  }

  // Right column on Page 1: Operational Metrics
  let ry = 36;
  drawText('RINGKASAN OPERASIONAL', rightX - 35, ry, 10, 'bold');
  ry += 7;
  const opsRows: Array<[string, string]> = [
    ['Jumlah Bahan Baku', String(db.ingredients.length)],
    ['Batch Aktif', String(db.batches.filter((b) => b.quantityRemaining > 0).length)],
    ['Jumlah Resep', String(db.recipes.length)],
    ['Produksi Selesai', String(db.productions.filter((p) => p.status === 'completed').length)],
    ['Log Suhu Keamanan Pangan', String(db.temperatureLogs.length)],
    ['Catatan Pengeluaran Periode Ini', String(transactions.length)],
  ];
  for (const [label, val] of opsRows) {
    drawFill(rightX - 35, ry - 4, 118, 7, 246);
    drawText(label, rightX - 32, ry, 8.5, 'normal');
    drawText(val, right, ry, 8.5, 'bold', { align: 'right' });
    ry += 8;
  }

  // Subsequent pages: Receipt-style expense details with photos
  for (const tx of transactions) {
    doc.addPage();
    pageHeader('NOTA PENGELUARAN DAPUR');
    y = 35;
    const items = tx.items || [];
    const subtotal = items.reduce(
      (sum, item) => sum + (tx.pricing === 'total' ? item.price : item.qty * item.price),
      0
    );
    const extra = Number(tx.extra || 0);
    const total = items.length ? subtotal + extra : tx.amount;
    const refs = tx.photos?.length ? tx.photos : tx.photo ? [tx.photo] : [];

    drawText('INFORMASI TRANSAKSI', left, y, 8, 'bold');
    y += 5;
    const info: Array<[string, string]> = [
      ['Tanggal', tx.date],
      ['Kategori', tx.category || '-'],
      ['Waktu Makan', tx.meal || 'Umum'],
      ['Sumber Dana', tx.funding || 'Ustadz'],
      ['Transaksi', tx.store || 'Belanja Dapur'],
      ['Catatan', tx.note || '-'],
    ];
    const infoW = (right - left) / 3;
    info.forEach(([label, value], i) => {
      const x = left + (i % 3) * infoW;
      const yy = y + Math.floor(i / 3) * 9;
      drawText(label, x, yy, 6.5, 'bold');
      drawText(value, x, yy + 4, 8, 'normal');
    });
    y += 22;
    drawLine(left, y, right, y, 0.35, 120);
    y += 8;
    const startY = y;
    drawText('RINCIAN BARANG', left, y, 8, 'bold');
    if (refs.length) drawText('LAMPIRAN FOTO NOTA', rightX, y, 8, 'bold');
    y += 5;

    const cols = [left, left + 13, left + 98, left + 124, right - 42, right];
    drawFill(left, y, leftW, 8, 35);
    setFont(7.5, 'bold', 255);
    doc.text('No.', cols[0] + 3, y + 5);
    doc.text('Nama Barang', cols[1] + 2, y + 5);
    doc.text('Jumlah', cols[2] + 2, y + 5);
    doc.text('Satuan', cols[3] + 2, y + 5);
    doc.text('Total Harga', cols[5] - 2, y + 5, { align: 'right' });
    y += 8;

    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      setFont(7.5);
      const lines = doc.splitTextToSize(item.name || '-', cols[2] - cols[1] - 4) as string[];
      const rowH = Math.max(8, lines.length * 3.8 + 4);
      if (y + rowH > mainBottom) {
        doc.addPage();
        pageHeader('NOTA PENGELUARAN DAPUR');
        y = 35;
      }
      const lineTotal = tx.pricing === 'total' ? item.price : item.qty * item.price;
      setFont(7.5);
      doc.text(String(index + 1), cols[0] + 3, y + 4);
      doc.text(lines, cols[1] + 2, y + 3);
      doc.text(formatQuantity(item.qty), cols[2] + 2, y + 4);
      doc.text(unitLabel(item.unit), cols[3] + 2, y + 4);
      doc.text(money(lineTotal), cols[5] - 2, y + 4, { align: 'right' });
      y += rowH;
      drawLine(left, y - 2, left + leftW, y - 2, 0.16, 205);
    }
    if (!items.length) {
      drawText('Tidak ada rincian barang.', left + 3, y + 5, 7.5);
      y += 10;
    }

    y += 4;
    drawLine(left, y, left + leftW, y, 0.35, 120);
    y += 6;
    drawFill(left, y - 4, leftW, 9, 242);
    drawText('TOTAL PENGELUARAN', left + 4, y + 1, 9, 'bold');
    drawText(money(total), left + leftW - 4, y + 1, 9, 'bold', { align: 'right' });

    if (refs.length) {
      let py = startY + 5;
      for (let i = 0; i < refs.length; i++) {
        const img = await normalizeReceiptImage(await readReceipt(refs[i]));
        if (!img) continue;
        try {
          const props = doc.getImageProperties(img);
          const scale = Math.min(
            rightW / props.width,
            Math.min(112, mainBottom - (startY + 5)) / props.height
          );
          const w = props.width * scale;
          const h = props.height * scale;
          drawFill(rightX, py, rightW, Math.min(h + 8, 120), 248);
          doc.addImage(
            img,
            img.startsWith('data:image/png') ? 'PNG' : 'JPEG',
            rightX + (rightW - w) / 2,
            py + 4,
            w,
            h
          );
          py += h + 10;
        } catch {
          drawText(`Foto ${i + 1}: gagal dibaca`, rightX, py, 7.5);
          py += 6;
        }
      }
    }
    drawLine(dividerX, startY - 5, dividerX, Math.min(mainBottom, y + 6), 0.25, 205);
  }

  for (let p = 1; p <= doc.getNumberOfPages(); p++) {
    doc.setPage(p);
    footer();
  }

  const fileName = `Kitchen-Ledger-Laporan-${localDateISO()}.pdf`;
  const pdfData = doc.output('arraybuffer');
  if (Capacitor.isNativePlatform()) {
    const result = await PdfSaver.savePdf({
      fileName,
      data: arrayBufferToBase64(pdfData),
    });
    return { fileName, path: result.path };
  }
  doc.save(fileName);
  return { fileName };
}

async function sha256Text(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return String(text.length);
}

export async function createBackupZip(db: KitchenDatabase): Promise<Blob> {
  const zip = new JSZip();
  let photoCount = 0;

  const exportedTransactions = await Promise.all(
    db.transactions.map(async (t) => {
      const refs = t.photos?.length ? t.photos : t.photo ? [t.photo] : [];
      if (!refs.length) return t;
      const files: string[] = [];
      for (let i = 0; i < refs.length; i++) {
        const resolved = await readReceipt(refs[i]);
        const match = resolved.match(/^data:(.*?);base64,(.*)$/);
        if (match) {
          const file = `photos/${t.id}-${i}.${imageExtension(resolved)}`;
          zip.file(file, match[2], { base64: true });
          files.push(file);
          photoCount++;
        }
      }
      return files.length ? { ...t, photo: files[0], photos: files } : t;
    })
  );

  const exportDb: KitchenDatabase = {
    ...db,
    transactions: exportedTransactions,
  };
  const databaseJson = JSON.stringify(exportDb);
  const checksum = await sha256Text(databaseJson);

  zip.file(
    'manifest.json',
    JSON.stringify({
      format: 'kitchen-ledger-backup',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      transactionCount: db.transactions.length,
      photoCount,
      checksum,
    })
  );
  zip.file('database.json', databaseJson);
  zip.file('transactions.json', JSON.stringify(exportedTransactions));

  return zip.generateAsync({ type: 'blob' });
}

export async function parseBackupFile(file: File | Blob, fileName = 'backup.zip'): Promise<KitchenDatabase> {
  if (fileName.endsWith('.zip')) {
    const zip = await JSZip.loadAsync(file);
    const mf = zip.file('manifest.json');
    if (!mf) throw new Error('manifest.json tidak ditemukan');
    const manifest = JSON.parse(await mf.async('text'));
    if (manifest.format !== 'kitchen-ledger-backup') {
      throw new Error('Format backup tidak dikenali');
    }

    const dbFile = zip.file('database.json');
    const txFile = zip.file('transactions.json');
    if (!dbFile && !txFile) throw new Error('Data backup tidak ditemukan');

    let rawPayload: unknown;
    if (dbFile) {
      const text = await dbFile.async('text');
      if (manifest.checksum) {
        const actual = await sha256Text(text);
        if (actual !== manifest.checksum) {
          throw new Error('Checksum backup tidak cocok (file korup)');
        }
      }
      rawPayload = JSON.parse(text);
    } else {
      rawPayload = JSON.parse(await txFile!.async('text'));
    }

    const migrated = migrateDatabase(rawPayload);
    const restoredTxs: Transaction[] = await Promise.all(
      migrated.transactions.map(async (t) => {
        const refs = t.photos?.length ? t.photos : t.photo ? [t.photo] : [];
        if (!refs.length) return t;
        const restored: string[] = [];
        for (const ref of refs) {
          const entry = zip.file(ref);
          if (!entry) continue;
          const b64 = await entry.async('base64');
          restored.push(
            await persistReceipt(`data:${imageMime(ref)};base64,${b64}`, t.id, restored.length)
          );
        }
        return restored.length ? { ...t, photo: restored[0], photos: restored } : t;
      })
    );

    return {
      ...migrated,
      transactions: restoredTxs,
    };
  }

  const text = await file.text();
  const json = JSON.parse(text);
  return migrateDatabase(json);
}
