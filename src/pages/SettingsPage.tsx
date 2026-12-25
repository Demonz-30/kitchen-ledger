import { APP_VERSION } from '../version';
import React, { useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Database,
  Download,
  FileText,
  Globe,
  HeartHandshake,
  Home,
  Info,
  Lock,
  MessageSquarePlus,
  Palette,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { localize } from '../i18n';
import { verifyDatabaseIntegrity } from '../db/migrations';
import { buildSampleKitchenDatabase } from '../db/sampleData';
import { createBackupZip, parseBackupFile } from '../services/export';
import { readImageAsDataUrl } from '../services/images';
import { playNotificationSound } from '../services/sound';
import { createId, localDateISO } from '../services/units';
import type { DensityMode, KitchenIdentity, Language, OperationMode, SoundPreset, ThemeMode } from '../types';

const ACCENT_PRESETS = ['#8b5cf6', '#10b981', '#06b6d4', '#f59e0b', '#f43f5e', '#6366f1'];

const THEME_GALLERY: Array<{
  id: string;
  name: string;
  theme: ThemeMode;
  accentColor: string;
  glassIntensity: number;
  blurStrength: number;
}> = [
  { id: 'violet-nebula', name: 'Violet Nebula', theme: 'dark', accentColor: '#8b5cf6', glassIntensity: 68, blurStrength: 18 },
  { id: 'arctic-blue', name: 'Arctic Blue', theme: 'light', accentColor: '#0ea5e9', glassIntensity: 74, blurStrength: 20 },
  { id: 'emerald-flow', name: 'Emerald Flow', theme: 'dark', accentColor: '#10b981', glassIntensity: 66, blurStrength: 18 },
  { id: 'graphite', name: 'Graphite', theme: 'dark', accentColor: '#64748b', glassIntensity: 72, blurStrength: 16 },
  { id: 'sunset-coral', name: 'Sunset Coral', theme: 'dark', accentColor: '#f97316', glassIntensity: 66, blurStrength: 18 },
  { id: 'ocean-teal', name: 'Ocean Teal', theme: 'dark', accentColor: '#14b8a6', glassIntensity: 68, blurStrength: 20 },
  { id: 'rose-quartz', name: 'Rose Quartz', theme: 'light', accentColor: '#f43f5e', glassIntensity: 76, blurStrength: 18 },
  { id: 'golden-hour', name: 'Golden Hour', theme: 'dark', accentColor: '#eab308', glassIntensity: 68, blurStrength: 18 },
  { id: 'midnight-amoled', name: 'Midnight AMOLED', theme: 'oled', accentColor: '#8b5cf6', glassIntensity: 82, blurStrength: 14 },
];

export function SettingsPage() {
  const { db, repo, storageKind, currentUser, notify, refreshState, setPage, lang, t, activeIdentity } = useApp();
  const text = (id: string, en: string) => localize(lang, id, en);
  const fileRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const [integrityMsg, setIntegrityMsg] = useState('');
  const [newOrgName, setNewOrgName] = useState('');
  type IdentityTextField = 'name' | 'category' | 'contact' | 'address' | 'description';
  const activeOrgKey = db.activeOrganizationId || db.organization?.id || 'default';
  const [identityDraft, setIdentityDraft] = useState<{
    orgId: string;
    values: Partial<Record<IdentityTextField, string>>;
  }>({ orgId: activeOrgKey, values: {} });
  const identityDraftValues = identityDraft.orgId === activeOrgKey ? identityDraft.values : {};
  const notifPrefs = db.notificationPrefs || {
    enabled: true,
    sound: 'chime' as SoundPreset,
    lowStockAlert: true,
    expiryAlert: true,
    tempAlert: true,
  };

  const updateAppearance = async (patch: Partial<typeof db.appearance>) => {
    if (!repo) return;
    const next = await repo.updateAppearance({ ...db.appearance, ...patch }, currentUser);
    refreshState(next);
  };

  const updateIdentity = async (patch: Partial<KitchenIdentity>) => {
    if (!repo) return;
    try {
      const next = await repo.updateOrganizationIdentity({ ...activeIdentity, ...patch }, currentUser);
      refreshState(next);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan profil dapur');
    }
  };

  const identityValue = (field: IdentityTextField): string =>
    identityDraftValues[field] ?? activeIdentity[field] ?? '';

  const setIdentityField = (field: IdentityTextField, value: string) => {
    setIdentityDraft({
      orgId: activeOrgKey,
      values: { ...identityDraftValues, [field]: value },
    });
  };

  const commitIdentityField = async (field: IdentityTextField) => {
    const value = identityDraftValues[field];
    if (value === undefined) return;
    if (value === (activeIdentity[field] ?? '')) return;
    await updateIdentity({ [field]: value });
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoDataUrl' | 'coverDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      await updateIdentity({ [field]: dataUrl });
      notify(field === 'logoDataUrl' ? 'Logo diperbarui' : 'Gambar sampul diperbarui');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengunggah gambar');
    } finally {
      e.target.value = '';
    }
  };

  const handleBackup = async () => {
    try {
      const blob = await createBackupZip(db);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `kitchen-ledger-backup-${localDateISO()}.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
      notify('Backup ZIP berhasil dibuat');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuat backup');
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !repo) return;
    try {
      const restored = await parseBackupFile(f, f.name);
      if (!window.confirm('Restore akan mengganti seluruh data saat ini. Lanjutkan?')) return;
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('kitchen-ledger-pre-restore', JSON.stringify(db));
        } catch {
          // Pre-restore snapshot is best-effort; quota limits must not block restore.
        }
      }
      const next = await repo.commit(restored, {
        user: currentUser,
        action: 'restore',
        entity: 'database',
        details: `Restore dari ${f.name}`,
      });
      refreshState(next);
      notify('Backup berhasil dipulihkan');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'File backup tidak valid');
    } finally {
      e.target.value = '';
    }
  };

  const handleIntegrityCheck = () => {
    const report = verifyDatabaseIntegrity(db);
    setIntegrityMsg(
      report.valid
        ? `Valid (${report.stats.transactions} transaksi, ${report.stats.ingredients} bahan, ${report.stats.batches} batch, ${report.warnings.length} peringatan)`
        : `Error: ${report.errors.join('; ')}`
    );
  };

  return (
    <div className="stack settings-page">
      <div className="glass-panel card-pad stack">
        <div className="row-between">
          <h3><Home size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />{text('Profil Dapur & Rumah Tangga', 'Kitchen & Household Profile')}</h3>
          <span className="badge">{text('Mode Universal', 'Universal Mode')}</span>
        </div>
        <div className="grid-2">
          <label className="field">
            {t('settings.identityName')}
            <input
              className="input"
              type="text"
              placeholder={text('Contoh: Dapur Keluarga / Dapur Utama', 'Example: Family Kitchen / Main Kitchen')}
              value={identityValue('name')}
              onChange={(e) => setIdentityField('name', e.target.value)}
              onBlur={() => commitIdentityField('name')}
            />
          </label>
          <label className="field">
            {text('Mode Operasional', 'Operating Mode')}
            <select
              className="select"
              value={db.appearance.operationMode || 'culinary'}
              onChange={(e) => updateAppearance({ operationMode: e.target.value as OperationMode })}
            >
              <option value="household">{text('Rumah Tangga & Keluarga', 'Household & Family')}</option>
              <option value="culinary">{text('Kuliner, Katering & UMKM', 'Culinary, Catering & SME')}</option>
              <option value="community">{text('Komunitas, Asrama & Pesantren', 'Community, Dormitory & Islamic School')}</option>
            </select>
          </label>
          <label className="field">
            <Globe size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />{text('Bahasa / Language', 'Language')}
            <select
              className="select"
              value={lang}
              onChange={(e) => updateAppearance({ language: e.target.value as Language })}
            >
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      </div>

      <div className="glass-panel card-pad stack">
        <div className="row-between">
          <h3>{t('settings.identity')}</h3>
          <span className="badge">Multi-Org</span>
        </div>

        <div className="grid-2">
          {(db.organizations || []).length > 0 && (
            <label className="field">
              {t('settings.switchOrg')}
              <select
                className="select"
                value={db.activeOrganizationId || db.organization?.id || ''}
                onChange={async (e) => {
                  if (!repo) return;
                  const next = await repo.switchOrganization(e.target.value, currentUser);
                  refreshState(next);
                  notify(text('Organisasi aktif diganti', 'Active organization changed'));
                }}
              >
                {(db.organizations || []).map((org) => (
                  <option key={org.id} value={org.id}>{org.name}</option>
                ))}
              </select>
            </label>
          )}
          <div className="field">
            <span>{t('settings.newOrg')}</span>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input
                className="input"
                type="text"
                placeholder={text('Nama organisasi baru...', 'New organization name...')}
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  if (!repo || !newOrgName.trim()) return;
                  const next = await repo.upsertOrganization(
                    {
                      id: createId(),
                      name: newOrgName.trim(),
                      mode: db.appearance.operationMode || 'culinary',
                      ownerId: currentUser?.id || 'owner',
                      createdAt: new Date().toISOString(),
                      identity: { name: newOrgName.trim() },
                    },
                    currentUser
                  );
                  refreshState(next);
                  setNewOrgName('');
                  notify(text('Organisasi baru dibuat', 'Organization created'));
                }}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div className="grid-3">
          <label className="field">
            {t('settings.identityCategory')}
            <input
              className="input"
              type="text"
              placeholder={text('Contoh: Katering / Rumah Tangga', 'Example: Catering / Household')}
              value={identityValue('category')}
              onChange={(e) => setIdentityField('category', e.target.value)}
              onBlur={() => commitIdentityField('category')}
            />
          </label>
          <label className="field">
            {t('settings.identityContact')}
            <input
              className="input"
              type="text"
              placeholder="0812... / email"
              value={identityValue('contact')}
              onChange={(e) => setIdentityField('contact', e.target.value)}
              onBlur={() => commitIdentityField('contact')}
            />
          </label>
          <label className="field">
            {t('settings.identityAddress')}
            <input
              className="input"
              type="text"
              placeholder={text('Alamat dapur...', 'Kitchen address...')}
              value={identityValue('address')}
              onChange={(e) => setIdentityField('address', e.target.value)}
              onBlur={() => commitIdentityField('address')}
            />
          </label>
        </div>

        <label className="field">
          {t('settings.identityDesc')}
          <input
            className="input"
            type="text"
            placeholder={text('Deskripsi singkat dapur atau rumah tangga...', 'Short kitchen or household description...')}
            value={identityValue('description')}
            onChange={(e) => setIdentityField('description', e.target.value)}
            onBlur={() => commitIdentityField('description')}
          />
        </label>

        <div className="grid-2">
          <div className="field">
            <span>{t('settings.identityLogo')}</span>
            {activeIdentity.logoDataUrl && (
              <img src={activeIdentity.logoDataUrl} alt="Logo preview" className="brandmark-img" style={{ width: 64, height: 64 }} />
            )}
            <div className="header-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => logoRef.current?.click()}>
                {activeIdentity.logoDataUrl ? t('settings.replaceImage') : t('settings.uploadImage')}
              </button>
              {activeIdentity.logoDataUrl && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => updateIdentity({ logoDataUrl: undefined })}>
                  {t('settings.removeImage')}
                </button>
              )}
            </div>
            <input ref={logoRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleImageUpload(e, 'logoDataUrl')} />
          </div>

          <div className="field">
            <span>{t('settings.identityCover')}</span>
            {activeIdentity.coverDataUrl && (
              <img src={activeIdentity.coverDataUrl} alt="Cover preview" className="identity-cover-preview" />
            )}
            <div className="header-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => coverRef.current?.click()}>
                {activeIdentity.coverDataUrl ? t('settings.replaceImage') : t('settings.uploadImage')}
              </button>
              {activeIdentity.coverDataUrl && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => updateIdentity({ coverDataUrl: undefined })}>
                  {t('settings.removeImage')}
                </button>
              )}
            </div>
            <input ref={coverRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleImageUpload(e, 'coverDataUrl')} />
          </div>
        </div>
      </div>

      <div className="glass-panel card-pad stack">
        <div className="row-between">
          <h3><Bell size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />{text('Notifikasi & Suara', 'Notifications & Sound')}</h3>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => playNotificationSound(notifPrefs.sound)}
          >
            <Volume2 size={14} /> {text('Tes Suara', 'Test Sound')}
          </button>
        </div>
        <div className="grid-2">
          <label className="field">
            {text('Suara Notifikasi', 'Notification Sound')}
            <select
              className="select"
              aria-label="Suara Notifikasi"
              value={notifPrefs.sound}
              onChange={async (e) => {
                if (!repo) return;
                const nextSound = e.target.value as SoundPreset;
                const next = await repo.updateNotificationPrefs({ ...notifPrefs, sound: nextSound }, currentUser);
                refreshState(next);
                playNotificationSound(nextSound);
              }}
            >
              <option value="chime">Chime (Default)</option>
              <option value="bell">Bell</option>
              <option value="soft">Soft</option>
              <option value="none">{text('Senyap (None)', 'Silent (None)')}</option>
            </select>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: '1.2rem' }}>
            <input
              type="checkbox"
              checked={notifPrefs.enabled}
              onChange={async (e) => {
                if (!repo) return;
                const next = await repo.updateNotificationPrefs({ ...notifPrefs, enabled: e.target.checked }, currentUser);
                refreshState(next);
              }}
            />
            {text('Aktifkan Suara Notifikasi Lokal', 'Enable Local Notification Sound')}
          </label>
        </div>
      </div>

      <div className="glass-panel card-pad stack">
        <div className="row-between">
          <h3><Palette size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />{text('Studio Tampilan', 'Appearance Studio')}</h3>
          <span className="badge">Liquid Glass Engine</span>
        </div>

        <div className="stack">
          <span className="muted">{text('Galeri Tema', 'Theme Gallery')}</span>
          <div className="grid-3">
            {THEME_GALLERY.map((preset) => {
              const isSelected =
                db.appearance.theme === preset.theme &&
                db.appearance.accentColor.toLowerCase() === preset.accentColor.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="glass-panel interactive card-pad row-between"
                  style={{
                    padding: '0.65rem 0.8rem',
                    borderColor: isSelected ? preset.accentColor : undefined,
                    boxShadow: isSelected ? `0 0 0 1px ${preset.accentColor}` : undefined,
                    textAlign: 'left',
                  }}
                  onClick={() => {
                    updateAppearance({
                      theme: preset.theme,
                      accentColor: preset.accentColor,
                      glassIntensity: preset.glassIntensity,
                      blurStrength: preset.blurStrength,
                    });
                    notify(`${text('Tema', 'Theme')}: ${preset.name}`);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background: preset.accentColor,
                        border: '2px solid rgba(255,255,255,0.45)',
                        flexShrink: 0,
                      }}
                    />
                    <strong style={{ fontSize: '0.82rem' }}>{preset.name}</strong>
                  </div>
                  <span className="muted" style={{ fontSize: '0.7rem' }}>{preset.theme.toUpperCase()}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid-3">
          <label className="field">
            {text('Tema', 'Theme')}
            <select
              className="select"
              value={db.appearance.theme}
              onChange={(e) => updateAppearance({ theme: e.target.value as ThemeMode })}
            >
              <option value="dark">Dark Glass</option>
              <option value="light">Light Glass</option>
              <option value="system">Ikuti Sistem</option>
              <option value="oled">OLED Pure Black</option>
              <option value="scheduled">Terjadwal (Siang/Malam)</option>
            </select>
          </label>

          {db.appearance.theme === 'scheduled' && (
            <>
              <label className="field">
                Mulai Gelap
                <input
                  className="input"
                  type="time"
                  value={db.appearance.scheduleStart}
                  onChange={(e) => updateAppearance({ scheduleStart: e.target.value })}
                />
              </label>
              <label className="field">
                Selesai Gelap
                <input
                  className="input"
                  type="time"
                  value={db.appearance.scheduleEnd}
                  onChange={(e) => updateAppearance({ scheduleEnd: e.target.value })}
                />
              </label>
            </>
          )}

          <label className="field">
            {text('Kepadatan Tata Letak', 'Layout Density')}
            <select
              className="select"
              value={db.appearance.density}
              onChange={(e) => updateAppearance({ density: e.target.value as DensityMode })}
            >
              <option value="compact">Compact</option>
              <option value="comfortable">Comfortable</option>
              <option value="spacious">Spacious</option>
            </select>
          </label>

          <label className="field">
            Intensitas Kaca ({db.appearance.glassIntensity}%)
            <input
              type="range"
              min="20"
              max="92"
              value={db.appearance.glassIntensity}
              onChange={(e) => updateAppearance({ glassIntensity: Number(e.target.value) })}
            />
          </label>

          <label className="field">
            Kekuatan Blur ({db.appearance.blurStrength}px)
            <input
              type="range"
              min="0"
              max="32"
              value={db.appearance.blurStrength}
              onChange={(e) => updateAppearance({ blurStrength: Number(e.target.value) })}
            />
          </label>

          <label className="field">
            Skala Teks ({Math.round(db.appearance.fontScale * 100)}%)
            <input
              type="range"
              min="0.9"
              max="1.2"
              step="0.05"
              value={db.appearance.fontScale}
              onChange={(e) => updateAppearance({ fontScale: Number(e.target.value) })}
            />
          </label>
        </div>

        <div className="row-between">
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <span className="muted">{text('Warna Aksen:', 'Accent Color:')}</span>
            {ACCENT_PRESETS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Pilih aksen ${color}`}
                onClick={() => updateAppearance({ accentColor: color })}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: color,
                  border: db.appearance.accentColor === color ? '2px solid #fff' : 'none',
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.82rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={db.appearance.animations}
                onChange={(e) => updateAppearance({ animations: e.target.checked })}
              />
              Animasi Halus
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={db.appearance.reducedMotion}
                onChange={(e) => updateAppearance({ reducedMotion: e.target.checked })}
              />
              Kurangi Gerakan
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={db.appearance.highContrast}
                onChange={(e) => updateAppearance({ highContrast: e.target.checked })}
              />
              Kontras Tinggi
            </label>
          </div>
        </div>
      </div>

      <div className="glass-panel card-pad stack">
        <div className="row-between">
          <h3><Database size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />{text('Database, Backup & Restore', 'Database, Backup & Restore')}</h3>
          <span className="badge green">Engine: {storageKind.toUpperCase()} · Schema v{db.schemaVersion}</span>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={handleBackup}>
            <Download size={16} /> Backup ZIP
          </button>
          <button className="btn btn-outline" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Restore (.zip / .json)
          </button>
          <button className="btn btn-outline" onClick={handleIntegrityCheck}>
            <ShieldCheck size={16} /> Cek Integritas DB
          </button>
          <button
            className="btn btn-outline"
            onClick={async () => {
              if (!repo) return;
              if (db.transactions.length > 0 && !window.confirm('Ganti data saat ini dengan data contoh dapur?')) return;
              const next = await repo.commit(buildSampleKitchenDatabase(db.users), {
                user: currentUser,
                action: 'seed',
                entity: 'database',
                details: 'Memuat data contoh dapur dari Pengaturan',
              });
              refreshState(next);
              notify(text('Data contoh dapur berhasil dimuat', 'Sample kitchen data loaded'));
            }}
          >
            <Sparkles size={16} /> Muat Data Contoh
          </button>
        </div>
        <input ref={fileRef} hidden type="file" accept=".zip,.json" onChange={handleRestore} />
        {integrityMsg && (
          <div className="badge green">
            <CheckCircle2 size={14} /> {integrityMsg}
          </div>
        )}
      </div>

      <div className="glass-panel card-pad stack">
        <div className="row-between">
          <h3><Smartphone size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />{text('Arsitektur Offline & Sinkronisasi', 'Offline Architecture & Sync')}</h3>
          <span className="badge">Honest Assessment</span>
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          Data tersimpan 100% lokal di perangkat ({storageKind.toUpperCase()}). Sinkronisasi cloud real-time,
          push notification jarak jauh, dan pembayaran QRIS belum tersedia; gunakan Backup ZIP atau berbagi WhatsApp
          untuk kolaborasi lintas perangkat.
        </p>
      </div>

      <div className="glass-panel card-pad stack">
        <div className="row-between">
          <h3><Info size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />{text('Informasi, Dukungan & Legal', 'Information, Support & Legal')}</h3>
          <span className="badge">v{APP_VERSION}</span>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-outline" onClick={() => setPage('about')}>
            <Info size={15} /> Tentang Aplikasi
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setPage('support')}>
            <HeartHandshake size={15} /> Dukung Developer
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setPage('feedback')}>
            <MessageSquarePlus size={15} /> Kirim Masukan
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setPage('privacy')}>
            <Lock size={15} /> Kebijakan Privasi
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setPage('terms')}>
            <FileText size={15} /> Syarat &amp; Ketentuan
          </button>
        </div>
      </div>
    </div>
  );
}
