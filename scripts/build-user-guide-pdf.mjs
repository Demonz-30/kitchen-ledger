import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jsPDF } from 'jspdf';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const guidePath = path.join(root, 'USER_GUIDE.md');
const outputPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(root, 'Kitchen-Ledger-Release', 'Documentation', 'Kitchen-Ledger-User-Guide.pdf');
const guide = fs.readFileSync(guidePath, 'utf8');
const pdf = new jsPDF({ format: 'a4', unit: 'mm', compress: true });
const width = pdf.internal.pageSize.getWidth();
const height = pdf.internal.pageSize.getHeight();
const left = 18;
const right = width - 18;
let y = 20;

pdf.setProperties({
  title: 'Kitchen Ledger User Guide',
  subject: 'Practical Kitchen Ledger application workflows',
  author: 'Kitchen Ledger',
  creator: 'Kitchen Ledger documentation build',
});

function addPage() {
  pdf.addPage();
  y = 20;
  pdf.setDrawColor(139, 92, 246);
  pdf.setLineWidth(0.6);
  pdf.line(left, 14, right, 14);
}

function ensureRoom(lines, lineHeight) {
  if (y + lines * lineHeight > height - 18) addPage();
}

pdf.setFillColor(139, 92, 246);
pdf.roundedRect(left, 26, 14, 14, 3, 3, 'F');
pdf.setTextColor(255, 255, 255);
pdf.setFont('helvetica', 'bold');
pdf.setFontSize(13);
pdf.text('KL', left + 3.2, 35.5);
pdf.setTextColor(27, 24, 42);
pdf.setFontSize(25);
pdf.text('Kitchen Ledger', left, 61);
pdf.setTextColor(107, 87, 153);
pdf.setFontSize(16);
pdf.setFont('helvetica', 'normal');
pdf.text('User Guide', left, 72);
pdf.setDrawColor(139, 92, 246);
pdf.setLineWidth(1.2);
pdf.line(left, 82, right, 82);
pdf.setTextColor(80, 74, 99);
pdf.setFontSize(10);
pdf.text('Version 2.0.1  |  Offline-first kitchen operations', left, 92);
pdf.text('Practical workflows for setup, daily use, reports, and backups.', left, 100);
y = 122;

for (const rawLine of guide.split(/\r?\n/)) {
  const line = rawLine.trim();
  if (!line || line === '# Kitchen Ledger User Guide') continue;

  if (line.startsWith('## ')) {
    const title = line.slice(3);
    ensureRoom(2, 8);
    y += 4;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.setTextColor(58, 38, 91);
    const wrapped = pdf.splitTextToSize(title, right - left);
    pdf.text(wrapped, left, y);
    y += wrapped.length * 7 + 2;
    continue;
  }

  if (line.startsWith('### ')) {
    ensureRoom(2, 7);
    y += 1;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(92, 65, 143);
    const wrapped = pdf.splitTextToSize(line.slice(4), right - left);
    pdf.text(wrapped, left, y);
    y += wrapped.length * 5.5 + 1;
    continue;
  }

  const numbered = line.match(/^(\d+)\.\s+(.*)$/);
  const bullet = line.startsWith('- ');
  const content = numbered ? `${numbered[1]}. ${numbered[2]}` : bullet ? `• ${line.slice(2)}` : line;
  const plain = content.replace(/\*\*(.*?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(47, 44, 55);
  const wrapped = pdf.splitTextToSize(plain, right - left - (bullet ? 2 : 0));
  ensureRoom(wrapped.length, 5.1);
  pdf.text(wrapped, left + (bullet ? 2 : 0), y);
  y += wrapped.length * 5.1 + 2;
}

const pages = pdf.internal.getNumberOfPages();
for (let page = 1; page <= pages; page += 1) {
  pdf.setPage(page);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(120, 116, 131);
  pdf.text('Kitchen Ledger  |  User Guide  |  Version 2.0.1', left, height - 9);
  pdf.text(`${page} / ${pages}`, right, height - 9, { align: 'right' });
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
pdf.save(outputPath);
process.stdout.write(`Created PDF user guide: ${outputPath}\n`);
