import React, { useState } from 'react';
import { ShieldAlert, Sparkles, Thermometer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getExpiringBatches } from '../services/inventory';
import { createId } from '../services/units';
import type { TemperatureLog } from '../types';

const ZONE_RANGES: Record<TemperatureLog['zone'], { min: number; max: number; label: string }> = {
  chiller: { min: 0, max: 5, label: 'Chiller (0–5°C)' },
  freezer: { min: -25, max: -15, label: 'Freezer (-25 s/d -15°C)' },
  hot_hold: { min: 60, max: 90, label: 'Hot Hold (60–90°C)' },
  ambient: { min: 15, max: 28, label: 'Suhu Ruang (15–28°C)' },
};

export function SafetyPage() {
  const { db, repo, currentUser, can, notify, refreshState } = useApp();
  const canWrite = can('safety:write');

  const [equip, setEquip] = useState('Chiller Utama');
  const [zone, setZone] = useState<TemperatureLog['zone']>('chiller');
  const [temp, setTemp] = useState('3.5');
  const [cleanArea, setCleanArea] = useState('Meja Persiapan & Kompor');
  const [cleanFreq, setCleanFreq] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const expiring = getExpiringBatches(db.batches, 7);

  const handleAddTemp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo) return;
    const range = ZONE_RANGES[zone];
    const tVal = Number(temp);
    const inRange = tVal >= range.min && tVal <= range.max;
    const next = await repo.addTemperatureLog(
      {
        id: createId(),
        equipmentName: equip.trim() || 'Peralatan',
        zone,
        temperatureC: tVal,
        minSafeC: range.min,
        maxSafeC: range.max,
        inRange,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        recordedBy: currentUser?.name || 'Staff',
      },
      currentUser
    );
    refreshState(next);
    notify(inRange ? 'Suhu aman dicatat' : 'Peringatan: Suhu di luar batas aman!');
  };

  const handleAddCleaning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo) return;
    const next = await repo.addCleaningLog(
      {
        id: createId(),
        area: cleanArea.trim() || 'Area Dapur',
        frequency: cleanFreq,
        completedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        completedBy: currentUser?.name || 'Staff',
        verified: true,
      },
      currentUser
    );
    refreshState(next);
    notify('Log kebersihan dicatat');
  };

  return (
    <div className="stack">
      <div className="grid-2">
        <form onSubmit={handleAddTemp} className="glass-panel card-pad stack">
          <h3><Thermometer size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />Log Suhu Peralatan</h3>
          <label className="field">
            Nama Peralatan
            <input className="input" value={equip} onChange={(e) => setEquip(e.target.value)} required />
          </label>
          <div className="grid-2">
            <label className="field">
              Zona
              <select className="select" value={zone} onChange={(e) => setZone(e.target.value as TemperatureLog['zone'])}>
                {Object.entries(ZONE_RANGES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Suhu (°C)
              <input className="input" type="number" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} required />
            </label>
          </div>
          {canWrite && (
            <button type="submit" className="btn btn-primary">
              Catat Suhu
            </button>
          )}
        </form>

        <form onSubmit={handleAddCleaning} className="glass-panel card-pad stack">
          <h3><Sparkles size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />Log Sanitasi & Kebersihan</h3>
          <label className="field">
            Area / Zona
            <input className="input" value={cleanArea} onChange={(e) => setCleanArea(e.target.value)} required />
          </label>
          <label className="field">
            Frekuensi
            <select className="select" value={cleanFreq} onChange={(e) => setCleanFreq(e.target.value as 'daily' | 'weekly' | 'monthly')}>
              <option value="daily">Harian</option>
              <option value="weekly">Mingguan</option>
              <option value="monthly">Bulanan</option>
            </select>
          </label>
          {canWrite && (
            <button type="submit" className="btn btn-primary">
              Tandai Bersih
            </button>
          )}
        </form>
      </div>

      <div className="grid-2">
        <div className="glass-panel card-pad stack">
          <h3>Monitor Kedaluwarsa (7 Hari)</h3>
          {expiring.length === 0 ? (
            <p className="muted">Tidak ada batch mendekati kedaluwarsa.</p>
          ) : (
            expiring.map((b) => {
              const ing = db.ingredients.find((i) => i.id === b.ingredientId);
              return (
                <div key={b.id} className="row-between">
                  <span>{ing?.name || b.batchCode} ({b.batchCode})</span>
                  <span className={`badge ${b.daysLeft <= 0 ? 'red' : 'amber'}`}>
                    {b.daysLeft <= 0 ? 'Expired' : `${b.daysLeft} hari lagi`}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <div className="glass-panel card-pad stack">
          <h3><ShieldAlert size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />Matriks Alergen Bahan</h3>
          {db.ingredients.filter((i) => i.allergens.length > 0).length === 0 ? (
            <p className="muted">Belum ada bahan dengan tag alergen.</p>
          ) : (
            db.ingredients
              .filter((i) => i.allergens.length > 0)
              .map((i) => (
                <div key={i.id} className="row-between">
                  <span>{i.name}</span>
                  <span className="badge amber">{i.allergens.join(', ')}</span>
                </div>
              ))
          )}
        </div>
      </div>

      <div className="glass-panel card-pad table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Peralatan</th>
              <th>Suhu</th>
              <th>Status</th>
              <th>Petugas</th>
            </tr>
          </thead>
          <tbody>
            {db.temperatureLogs.slice(0, 25).map((t) => (
              <tr key={t.id}>
                <td>{t.timestamp}</td>
                <td>{t.equipmentName}</td>
                <td>{t.temperatureC}°C</td>
                <td>
                  <span className={`badge ${t.inRange ? 'green' : 'red'}`}>
                    {t.inRange ? 'Aman' : 'Di Luar Batas'}
                  </span>
                </td>
                <td>{t.recordedBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
