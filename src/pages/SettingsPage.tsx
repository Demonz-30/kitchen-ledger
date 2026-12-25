import React, { useRef, useState } from 'react';
import { CheckCircle2, Database, Download, Palette, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { verifyDatabaseIntegrity } from '../db/migrations';
import { buildSampleKitchenDatabase } from '../db/sampleData';
import { createBackupZip, parseBackupFile } from '../services/export';
import type { DensityMode, ThemeMode } from '../types';

const ACCENT_PRESETS = ['#8b5cf6', '#10b981', '#06b6d4', '#f59e0b', '#f43f5e', '#6366f1'];

export function SettingsPage() {
  const { db, repo, storageKind, currentUser, notify, refreshState } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [integrityMsg, setIntegrityMsg] = useState('');

  const updateAppearance = async (patch: Partial<typeof db.appearance>) => {
    if (!repo) return;
    const next = await repo.updateAppearance({ ...db.appearance, ...patch });
    refreshState(next);
  };

  const handleBackup = async () => {
    const blob = await createBackupZip(db);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kitchen-ledger-backup-${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    notify('Backup ZIP berhasil dibuat');
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !repo) return;
    try {
      const restored = await parseBackupFile(f, f.name);
      if (!window.confirm('Restore akan mengganti seluruh data saat ini. Lanjutkan?')) return;
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('kitchen-ledger-pre-restore', JSON.stringify(db));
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
    <div className="stack">
      <div className="glass-panel card-pad stack">
        <div className="row-between">
          <h3><Palette size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />Appearance Studio</h3>
          <span className="badge">Liquid Glass Engine</span>
        </div>

        <div className="grid-3">
          <label className="field">
            Tema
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
            Kepadatan Tata Letak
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
            <span className="muted">Warna Aksen:</span>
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
          <h3><Database size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />Database, Backup & Restore</h3>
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
              notify('Data contoh dapur berhasil dimuat');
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
    </div>
  );
}
