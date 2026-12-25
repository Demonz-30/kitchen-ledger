import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE, createEmptyDatabase } from '../db/defaults';
import { migrateDatabase } from '../db/migrations';
import { applyAppearanceToDocument, resolveEffectiveTheme } from '../services/appearance';
import type { AppearanceSettings } from '../types';

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');
}

function cssBlock(css: string, selector: string): string {
  const start = css.indexOf(selector);
  if (start < 0) return '';
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return open >= 0 && close > open ? css.slice(start, close + 1) : '';
}

function readPngInfo(relativePath: string) {
  const buffer = fs.readFileSync(path.resolve(process.cwd(), relativePath));
  const chunks: Buffer[] = [];
  let offset = 8;
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') chunks.push(buffer.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(chunks));
  const colorType = buffer[25];
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    colorType,
    firstPixelAlpha: colorType === 6 ? raw[4] : 255,
  };
}

describe('Branding, splash visibility, and theme defaults', () => {
  const originalDataset = { ...document.documentElement.dataset };

  afterEach(() => {
    document.documentElement.dataset.theme = originalDataset.theme ?? 'dark';
    document.documentElement.style.cssText = '';
    delete document.documentElement.dataset.density;
    delete document.documentElement.dataset.contrast;
    delete document.documentElement.dataset.motion;
  });

  it('uses the dark-purple dark theme for fresh installations', () => {
    expect(DEFAULT_APPEARANCE.theme).toBe('dark');
    expect(DEFAULT_APPEARANCE.accentColor).toBe('#8b5cf6');
    expect(createEmptyDatabase().appearance).toEqual(DEFAULT_APPEARANCE);
    expect(resolveEffectiveTheme(DEFAULT_APPEARANCE)).toBe('dark');

    applyAppearanceToDocument(createEmptyDatabase().appearance);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('preserves saved theme preferences for returning users and falls back for invalid values', () => {
    const saved: AppearanceSettings = {
      ...DEFAULT_APPEARANCE,
      theme: 'light',
      accentColor: '#0ea5e9',
      glassIntensity: 74,
    };
    const migrated = migrateDatabase({
      ...createEmptyDatabase(),
      schemaVersion: 2,
      appearance: saved,
    });
    expect(migrated.appearance.theme).toBe('light');
    expect(migrated.appearance.accentColor).toBe('#0ea5e9');
    expect(migrated.appearance.glassIntensity).toBe(74);

    applyAppearanceToDocument(migrated.appearance);
    expect(document.documentElement.dataset.theme).toBe('light');

    applyAppearanceToDocument({ ...DEFAULT_APPEARANCE, theme: 'oled' });
    expect(document.documentElement.dataset.theme).toBe('oled');

    const invalid = migrateDatabase({
      ...createEmptyDatabase(),
      appearance: { theme: 'unknown-theme' },
    });
    expect(invalid.appearance.theme).toBe('dark');
  });

  it('plays the uncropped 9:16 splash video over pure black with a visible transparent logo', () => {
    const css = readProjectFile('src/styles/theme.css');
    const html = readProjectFile('index.html');
    const splash = cssBlock(css, '.startup-intro::before');
    const video = cssBlock(css, '.startup-intro-video');
    const holdLogo = cssBlock(css, '.startup-intro-logo');

    expect(html).toContain('data-theme="dark"');
    expect(html).toContain('#08021a');
    expect(splash).toContain('#000000');
    expect(splash).toContain('background-image: none');
    expect(splash).not.toContain('transition: opacity');
    expect(splash).not.toContain('radial-gradient');
    expect(splash).not.toContain('linear-gradient');
    expect(splash).not.toContain('var(--bg-canvas)');
    expect(video).toContain('aspect-ratio: 9 / 16');
    expect(video).toContain('object-fit: contain');
    expect(video).toContain('background: transparent');
    expect(video).toContain('filter: none');
    expect(video).not.toContain('mix-blend-mode');
    expect(holdLogo).toContain('drop-shadow');

    const introSource = readProjectFile('src/components/StartupIntro.tsx');
    expect(introSource).toContain('/branding/kitchen-ledger-intro-alpha.webm');
    expect(introSource).toContain('/branding/kitchen-ledger-intro-alpha.mp4');
    expect(fs.statSync(path.resolve(process.cwd(), 'public/branding/kitchen-ledger-intro-alpha.webm')).size).toBeGreaterThan(1_000_000);
    expect(fs.statSync(path.resolve(process.cwd(), 'public/branding/kitchen-ledger-intro-alpha.mp4')).size).toBeGreaterThan(500_000);
  });

  it('recolors only the light-theme Kitchen wordmark and adds icon contrast without recoloring the icon', () => {
    const css = readProjectFile('src/styles/theme.css');
    const fullLogo = cssBlock(css, ":root[data-theme='light'] .brand-full-logo");
    const brandmark = cssBlock(css, ":root[data-theme='light'] .brandmark-symbol");
    const lightLogo = path.resolve(process.cwd(), 'public/branding/kitchen-ledger-logo-light.png');
    const originalLogo = path.resolve(process.cwd(), 'public/branding/kitchen-ledger-logo-transparent.png');

    expect(fs.existsSync(lightLogo)).toBe(true);
    expect(fs.statSync(lightLogo).size).toBeGreaterThan(50_000);
    expect(fs.existsSync(originalLogo)).toBe(true);
    expect(readPngInfo('public/branding/kitchen-ledger-logo-light.png')).toMatchObject({
      width: 784,
      height: 771,
      colorType: 6,
    });
    expect(readPngInfo('public/branding/kitchen-ledger-logo-transparent.png')).toMatchObject({
      width: 784,
      height: 771,
      colorType: 6,
    });
    expect(fullLogo).toContain('content: url(\'/branding/kitchen-ledger-logo-light.png\')');
    expect(fullLogo).toContain('drop-shadow');
    expect(fullLogo).not.toContain('brightness(');
    expect(brandmark).toContain('drop-shadow');
    expect(brandmark).not.toContain('brightness(');
    expect(css).not.toContain(':root[data-theme=\'light\'] .startup-flight-full-logo');
  });

  it('uses transparent official assets without decorative logo boxes in app pages', () => {
    const css = readProjectFile('src/styles/theme.css');
    const brandmark = cssBlock(css, '.brandmark {');
    const brandmarkSymbol = cssBlock(css, '.brandmark-symbol {');
    const fullLogo = cssBlock(css, '.brand-full-logo {');
    const brandmarkImg = cssBlock(css, '.brandmark-img {');

    expect(brandmark).toContain('background: transparent');
    expect(brandmark).not.toContain('linear-gradient');
    expect(brandmarkSymbol).toContain('object-fit: contain');
    expect(fullLogo).toContain('background: transparent');
    expect(fullLogo).toContain('border: 0');
    expect(fullLogo).toContain('box-shadow: none');
    expect(brandmarkImg).toContain('background: transparent');
    expect(brandmarkImg).not.toContain('box-shadow: 0');

    const brandingFiles = [
      'src/App.tsx',
      'src/components/AuthGate.tsx',
      'src/pages/MenuPage.tsx',
      'src/pages/AboutPage.tsx',
      'src/pages/SupportPage.tsx',
    ];
    for (const file of brandingFiles) {
      const source = readProjectFile(file);
      expect(source).not.toContain('/branding/kitchen-ledger-app-icon.png');
      expect(source).toMatch(/kitchen-ledger-(symbol|logo)-transparent\.png/);
    }
  });

  it('ships genuinely transparent web favicons, PWA icons, and Android launcher resources', () => {
    const html = readProjectFile('index.html');
    const favicon = readProjectFile('public/favicon.svg');
    const manifest = JSON.parse(readProjectFile('public/manifest.webmanifest')) as {
      icons: Array<{ src: string; sizes: string; purpose?: string }>;
    };
    const transparentIcons = [
      'public/branding/kitchen-ledger-favicon-16.png',
      'public/branding/kitchen-ledger-favicon-32.png',
      'public/branding/kitchen-ledger-icon-192.png',
      'public/branding/kitchen-ledger-icon-512.png',
      'android/app/src/main/res/mipmap-mdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-hdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-xhdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png',
      'android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png',
      'android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png',
      'android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png',
      'android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png',
      'android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png',
      'android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png',
      'android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png',
    ];

    for (const file of transparentIcons) {
      expect(readPngInfo(file).colorType, file).toBe(6);
      expect(readPngInfo(file).firstPixelAlpha, file).toBe(0);
    }
    // iOS composites alpha itself, so the Apple touch icon intentionally stays opaque.
    expect(readPngInfo('public/branding/kitchen-ledger-apple-touch-icon.png')).toMatchObject({
      width: 180,
      height: 180,
      firstPixelAlpha: 255,
    });

    expect(manifest.icons.map((icon) => icon.src)).toEqual([
      '/branding/kitchen-ledger-icon-192.png',
      '/branding/kitchen-ledger-icon-512.png',
    ]);
    expect(manifest.icons.every((icon) => (icon.purpose ?? 'any') === 'any')).toBe(true);
    expect(favicon).toContain('data:image/png;base64,');
    expect(favicon).not.toContain('<rect');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).not.toContain('href="/branding/kitchen-ledger-app-icon.png"');
    expect(html).toContain('/branding/kitchen-ledger-favicon-32.png');
    expect(html).toContain('/branding/kitchen-ledger-icon-192.png');

    for (const file of [
      'android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      'android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    ]) {
      const adaptive = readProjectFile(file);
      expect(adaptive).toContain('android:drawable="@android:color/transparent"');
      expect(adaptive).not.toContain('@color/ic_launcher_background');
    }
    expect(readProjectFile('android/app/src/main/res/drawable/ic_launcher_background.xml')).toContain(
      '#00000000'
    );
  });
});
