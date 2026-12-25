import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jsPDF } from 'jspdf';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'Kitchen-Ledger-Release', 'Documentation');
const guideText = fs.readFileSync(path.join(root, 'USER_GUIDE.md'), 'utf8');
const logoPath = path.join(root, 'public', 'branding', 'kitchen-ledger-logo-transparent.png');
const logo = fs.readFileSync(logoPath).toString('base64');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const brand = [139, 92, 246];
const ink = [28, 27, 38];
const muted = [91, 88, 105];
const pageW = 210;
const pageH = 297;

const profile = [
  ['Product at a glance', [
    'Kitchen Ledger is an offline-first kitchen operations application for household kitchens, community kitchens, and food-service operations.',
    'It brings stock, recipes, purchasing, production, finance, food-safety records, team workflows, and reports into one device-local workspace.',
    'The value proposition is practical record keeping with local data storage and workflows that remain available without a server connection.',
  ]],
  ['Implemented capabilities', [
    'Dashboard and operational summaries; ingredients, batches, stock movements, and stock counts; recipes with ingredient quantities, instructions, allergen notes, and costing.',
    'Purchase orders, suppliers, receiving, shopping lists, production records, and ingredient consumption; income, expenses, personal advances, and reimbursements.',
    'Food-safety temperature and cleaning logs, expiry alerts, team roles, invitations, tasks, checklists, and report exports to PDF and spreadsheets.',
    'Local ZIP backup and restore, integrity checking, English and Indonesian interface labels, and configurable appearance and notification preferences.',
  ]],
  ['Interface and visual identity', [
    'The interface uses the Kitchen Ledger violet identity, branded app icons, a startup introduction, glass-style surfaces, responsive navigation, and configurable visual settings.',
    'Available appearance controls include light, dark, system, scheduled, and OLED modes, accent color, glass intensity, blur, density, text scale, contrast, and motion preferences.',
    'The project includes desktop web and Android packaging through Capacitor. Android package: com.demonzdev.kitchenledger.',
  ]],
  ['Technical specifications', [
    `Project version ${version}; Android version code 3; minimum Android API 24; target Android API 36.`,
    'The web application uses React and TypeScript with Vite. Browser data uses IndexedDB; Android data uses SQLite through Capacitor.',
    'Development requirements documented by the project: Node.js 22 and npm. Android builds require JDK 21, Android SDK Platform 36, and build tools 36.0.0.',
    'Cloud synchronization is not implemented. Data remains device-local; backup and restore are the provided way to move records between installations.',
  ]],
  ['Install and support', [
    'Android installation uses a signed APK from a trusted release source. Verify the SHA-256 checksum published alongside the exact APK before installing.',
    'In-app support links open the project support page, WhatsApp feedback at +62 896 7521 0655, and the public email contact demonzdev01@gmail.com. The maintainer confirmed these public contact details.',
    'Source project: Demonz-30/kitchen-ledger. A public download repository and stable public APK URL have not yet been configured.',
  ]],
];

const technical = [
  ['Architecture', [
    'React 19 and TypeScript application built with Vite. Capacitor packages the web application for Android.',
    'Persistent browser storage is IndexedDB. Android storage is SQLite through the Capacitor community SQLite plugin.',
    'Application context, repository, migration, export, finance, appearance, image, receipt, unit, and notification services separate UI and data workflows.',
  ]],
  ['Data and security boundaries', [
    'Operational data is device-local; cloud sync is not implemented. Local PIN sign-in and team role checks support on-device access workflows.',
    'Backup archives may contain operational, staff, financial, and receipt data. Keep them private and store them securely.',
    'Android backup is disabled in the manifest. A local PIN does not encrypt every operating-system backup or exported file.',
    'Release signing material is expected outside the repository. CI uses GitHub Actions Secrets; no credential values belong in source control.',
  ]],
  ['Build and release', [
    `Current source version: ${version}; Android version code 3; package com.demonzdev.kitchenledger.`,
    'The release workflow validates the tag and version metadata, runs lint, TypeScript, tests, web build, and Android sync, then signs and verifies the APK.',
    'The local verified APK has an APK Signature Scheme v2 signature. Its SHA-256 is recorded in release-assets/SHA256SUMS.',
    'Tag builds upload a 90-day Actions artifact. Public distribution only runs after manual workflow dispatch with publish_public_release=true; tag pushes do not publish.',
    'The existing release keystore stays outside source control. CI signing secrets, a scoped public token, and the release-only destination remain GitHub-side setup tasks.',
  ]],
  ['Platform and limits', [
    'Web: current project Node.js 22 development requirements and a modern browser. Android: API 24 minimum, API 36 target.',
    'Desktop and responsive mobile-viewport screenshots were captured from the production web build in Chrome. No physical Android device or emulator screenshot or installation check is recorded.',
    'No public download URL or configured public distribution repository is available yet. The maintainer confirmed the public support contacts listed in the product profile.',
  ]],
];

function clean(s) {
  return s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2022/g, '-').replace(/[^\x20-\x7e]/g, '');
}

function makeDoc(title, subtitle, sections, filename, options = {}) {
  const pdf = new jsPDF({ format: 'a4', unit: 'mm', compress: true });
  pdf.setProperties({ title, subject: subtitle, author: 'Kitchen Ledger', creator: 'Kitchen Ledger release documentation' });
  const left = 18;
  const right = 192;
  let page = 1;
  function header(label) {
    pdf.setDrawColor(...brand); pdf.setLineWidth(0.45); pdf.line(left, 14, right, 14);
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8); pdf.setTextColor(...brand); pdf.text(label.toUpperCase(), left, 10);
  }
  function footer() {
    const count = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= count; i++) {
      pdf.setPage(i); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(...muted);
      pdf.text(`Kitchen Ledger  |  Version ${version}`, left, 287);
      pdf.text(`${i} / ${count}`, right, 287, { align: 'right' });
    }
  }
  function newPage(label = title) { pdf.addPage(); page += 1; header(label); }
  function paragraph(text, size = 10.5) {
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(size); pdf.setTextColor(...ink);
    const lines = pdf.splitTextToSize(clean(text), right - left - 3);
    if (pdf.lastAutoTable) delete pdf.lastAutoTable;
    if (y + lines.length * 5.4 > 272) { newPage(); y = 25; }
    pdf.text(lines, left, y); y += lines.length * 5.4 + 3.2;
  }

  pdf.setFillColor(248, 246, 255); pdf.rect(0, 0, pageW, pageH, 'F');
  pdf.addImage(`data:image/png;base64,${logo}`, 'PNG', left, 23, 54, 36, undefined, 'FAST');
  pdf.setFillColor(...brand); pdf.roundedRect(left, 78, 174, 1.5, 0.75, 0.75, 'F');
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(25); pdf.setTextColor(...ink);
  pdf.text(title, left, 103, { maxWidth: 174 });
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(12); pdf.setTextColor(...muted);
  pdf.text(subtitle, left, 118, { maxWidth: 170 });
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.setTextColor(...brand);
  pdf.text(`RELEASE ${version}  |  ANDROID VERSION CODE 3`, left, 143);
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); pdf.setTextColor(...ink);
  pdf.text('Offline-first kitchen operations', left, 156);
  pdf.text('Kitchen Ledger', left, 267);

  newPage('Contents');
  let y = 29;
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(20); pdf.setTextColor(...ink); pdf.text('Contents', left, y); y += 17;
  sections.forEach(([heading], i) => {
    pdf.setFillColor(...brand); pdf.circle(left + 2, y - 1, 1.4, 'F');
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(11); pdf.setTextColor(...ink); pdf.text(clean(heading), left + 8, y);
    pdf.setFontSize(9); pdf.setTextColor(...muted); pdf.text(String(i + 3), right, y, { align: 'right' });
    pdf.setDrawColor(220, 216, 230); pdf.setLineWidth(0.2); pdf.line(left + 9, y + 3, right, y + 3);
    y += 13;
  });
  (options.images || []).forEach((shot, i) => {
    pdf.setFillColor(...brand); pdf.circle(left + 2, y - 1, 1.4, 'F');
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(11); pdf.setTextColor(...ink); pdf.text(clean(shot.title), left + 8, y);
    pdf.setFontSize(9); pdf.setTextColor(...muted); pdf.text(String(sections.length + i + 3), right, y, { align: 'right' });
    pdf.setDrawColor(220, 216, 230); pdf.setLineWidth(0.2); pdf.line(left + 9, y + 3, right, y + 3);
    y += 13;
  });
  if (options.coverNote) {
    y += 8; pdf.setFillColor(246, 243, 255); pdf.roundedRect(left, y, 174, 25, 3, 3, 'F');
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9); pdf.setTextColor(91, 63, 157); pdf.text('SCREENSHOT EVIDENCE', left + 5, y + 8);
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); pdf.setTextColor(...ink);
    pdf.text(pdf.splitTextToSize(clean(options.coverNote), 164), left + 5, y + 15);
  }
  for (const [heading, paragraphs] of sections) {
    newPage(heading); y = 31;
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(19); pdf.setTextColor(...ink); pdf.text(clean(heading), left, y); y += 14;
    for (const p of paragraphs) paragraph(p);
  }
  for (const shot of options.images || []) {
    newPage(shot.title);
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(17); pdf.setTextColor(...ink); pdf.text(clean(shot.title), left, 31);
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9.5); pdf.setTextColor(...muted);
    const caption = pdf.splitTextToSize(clean(shot.caption), right - left);
    pdf.text(caption, left, 40);
    const data = fs.readFileSync(path.join(root, shot.path)).toString('base64');
    const img = `data:image/png;base64,${data}`;
    const mobile = shot.path.includes('/Mobile/');
    const maxW = mobile ? 105 : 174;
    const maxH = mobile ? 218 : 205;
    const ratio = mobile ? 412 / 892 : 1440 / 1000;
    const w = Math.min(maxW, maxH * ratio);
    const h = w / ratio;
    pdf.addImage(img, 'PNG', (pageW - w) / 2, 49, w, h, undefined, 'FAST');
  }
  footer();
  fs.mkdirSync(outDir, { recursive: true });
  pdf.save(path.join(outDir, filename));
}

const guideSections = [];
for (const line of guideText.split(/\r?\n/)) {
  if (line.startsWith('## ')) guideSections.push([line.slice(3), []]);
  else if (line.startsWith('### ')) guideSections.push([line.slice(4), []]);
  else if ((line.startsWith('- ') || /^\d+\. /.test(line)) && guideSections.length) {
    guideSections.at(-1)[1].push(line.replace(/^[-\d. ]+/, '').replace(/\*\*/g, '').replace(/`/g, ''));
  }
}
if (!guideSections.length) throw new Error('USER_GUIDE.md has no sections');

makeDoc('Kitchen Ledger Product Profile', 'Product brochure and capability overview', profile, 'Kitchen-Ledger-Product-Profile.pdf', {
  images: [
    { title: 'Dashboard · Desktop', path: 'Kitchen-Ledger-Release/Screenshots/Desktop/01-dashboard-dark.png', caption: 'The app dashboard combines operational totals, recent cash flow, stock alerts, and food-cost summaries. Values shown come from the built-in sample kitchen database.' },
    { title: 'Navigation · Mobile viewport', path: 'Kitchen-Ledger-Release/Screenshots/Mobile/02-navigation-menu-light.png', caption: 'The responsive menu exposes kitchen workflows in a mobile browser viewport. This is browser-emulated responsive layout evidence, not an Android device capture.' },
  ],
});
makeDoc('Kitchen Ledger User Guide', 'Installation and practical workflows', guideSections, 'Kitchen-Ledger-User-Guide.pdf', {
  coverNote: 'Real screenshots were captured from the local production web build. Mobile images use a responsive browser viewport; they are not Android-device captures. Dashboard and records use the app built-in sample kitchen data.',
  images: [
    { title: 'Dashboard · Desktop', path: 'Kitchen-Ledger-Release/Screenshots/Desktop/01-dashboard-dark.png', caption: 'Review the top operational pulse and totals, then scan cash flow, expense distribution, alerts, and food-cost panels. Sample data is illustrative.' },
    { title: 'Menu · Mobile viewport', path: 'Kitchen-Ledger-Release/Screenshots/Mobile/02-navigation-menu-light.png', caption: 'Open the bottom Menu control to reach the full responsive navigation list. This capture is a browser mobile viewport.' },
    { title: 'Expense entry form · Desktop', path: 'Kitchen-Ledger-Release/Screenshots/Desktop/08-finance-expense-form-dark.png', caption: 'The expense form includes date, merchant, meal, category, line items, funding source, inventory purchase, receipt capture, and notes.' },
    { title: 'Settings · Light appearance', path: 'Kitchen-Ledger-Release/Screenshots/Desktop/06-settings-light.png', caption: 'Settings includes kitchen identity, language, local notification sound, and Appearance Studio controls.' },
  ],
});
makeDoc('Kitchen Ledger Technical Overview', 'Architecture, data boundaries, and release details', technical, 'Kitchen-Ledger-Technical-Overview.pdf', {
  images: [
    { title: 'Settings · Desktop', path: 'Kitchen-Ledger-Release/Screenshots/Desktop/06-settings-light.png', caption: 'Actual app settings screen from the local production web build. Responsive and theme screenshots document web UI only; no Android device capture was available.' },
  ],
});
process.stdout.write(`Created 3 PDFs in ${outDir}\n`);
