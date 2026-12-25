import type { AppearanceSettings } from '../types';

export function resolveEffectiveTheme(settings: AppearanceSettings, now = new Date()): 'dark' | 'light' | 'oled' {
  if (settings.theme === 'dark' || settings.theme === 'light' || settings.theme === 'oled') {
    return settings.theme;
  }
  if (settings.theme === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  }
  // Scheduled theme: dark between scheduleStart and scheduleEnd
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const start = settings.scheduleStart || '18:00';
  const end = settings.scheduleEnd || '06:00';
  const isNight = start <= end ? hhmm >= start && hhmm < end : hhmm >= start || hhmm < end;
  return isNight ? 'dark' : 'light';
}

export function safeAccentColor(value: unknown): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '#8b5cf6';
}

export function applyAppearanceToDocument(settings: AppearanceSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const effective = resolveEffectiveTheme(settings);

  root.dataset.theme = effective;
  root.dataset.density = ['compact', 'comfortable', 'spacious'].includes(settings.density)
    ? settings.density
    : 'comfortable';
  root.dataset.contrast = settings.highContrast ? 'high' : 'normal';
  root.dataset.motion = settings.reducedMotion || !settings.animations ? 'reduced' : 'full';

  root.style.setProperty('--accent', safeAccentColor(settings.accentColor));
  const alpha = Math.max(0.15, Math.min(0.95, settings.glassIntensity / 100));
  root.style.setProperty('--glass-alpha', String(alpha));
  root.style.setProperty('--glass-blur', `${Math.max(0, Math.min(36, settings.blurStrength))}px`);
  root.style.setProperty('--font-scale', String(Math.max(0.85, Math.min(1.25, settings.fontScale || 1))));
}
