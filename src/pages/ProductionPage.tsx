import React, { useState } from 'react';
import { CheckCircle2, ChefHat, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { createId, localDateISO, rupiah } from '../services/units';
import type { Meal } from '../types';

export function ProductionPage() {
  const { db, repo, currentUser, can, notify, refreshState } = useApp();
  const canWrite = can('production:write');

  const [recipeId, setRecipeId] = useState('');
  const [date, setDate] = useState(localDateISO());
  const [meal, setMeal] = useState<Meal>('Makan Siang');
  const [planned, setPlanned] = useState('20');

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !recipeId) return;
    const next = await repo.scheduleProduction(
      {
        id: createId(),
        recipeId,
        scheduledDate: date,
        meal,
        plannedPortions: Math.max(1, Number(planned) || 1),
        actualPortions: 0,
        leftoverPortions: 0,
        wastePortions: 0,
        status: 'scheduled',
        consumedCost: 0,
      },
      currentUser
    );
    refreshState(next);
    notify('Jadwal produksi dibuat');
  };

  const handleComplete = async (planId: string, plannedPortions: number) => {
    if (!repo) return;
    const actualRaw = window.prompt('Porsi aktual dihasilkan:', String(plannedPortions));
    if (!actualRaw) return;
    const leftoverRaw = window.prompt('Sisa porsi (leftover):', '0') || '0';
    const wasteRaw = window.prompt('Waste porsi:', '0') || '0';
    const wasteReason = Number(wasteRaw) > 0 ? window.prompt('Alasan waste:', 'Sisa/rusak') || '' : '';

    const next = await repo.completeProduction(
      planId,
      Math.max(1, Number(actualRaw) || plannedPortions),
      Math.max(0, Number(leftoverRaw) || 0),
      Math.max(0, Number(wasteRaw) || 0),
      wasteReason,
      currentUser
    );
    refreshState(next);
    notify('Produksi selesai & bahan baku dikonsumsi (FIFO)');
  };

  return (
    <div className="stack">
      {canWrite && (
        <form onSubmit={handleSchedule} className="glass-panel card-pad grid-3">
          <label className="field">
            Resep
            <select className="select" value={recipeId} onChange={(e) => setRecipeId(e.target.value)} required>
              <option value="">Pilih resep...</option>
              {db.recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.portions} porsi/batch)
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Tanggal
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="field">
            Waktu Makan
            <select className="select" value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
              <option value="Makan Pagi">Makan Pagi</option>
              <option value="Makan Siang">Makan Siang</option>
              <option value="Makan Sore">Makan Sore</option>
              <option value="Umum">Umum</option>
            </select>
          </label>
          <label className="field">
            Target Porsi
            <input className="input" type="number" min="1" value={planned} onChange={(e) => setPlanned(e.target.value)} />
          </label>
          <div style={{ display: 'flex', alignItems: 'end' }}>
            <button type="submit" className="btn btn-primary">
              <Plus size={16} /> Jadwalkan Produksi
            </button>
          </div>
        </form>
      )}

      <div className="glass-panel card-pad table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Resep</th>
              <th>Waktu</th>
              <th>Rencana / Aktual</th>
              <th>Leftover / Waste</th>
              <th>HPP FIFO</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {db.productions.map((p) => {
              const recipe = db.recipes.find((r) => r.id === p.recipeId);
              return (
                <tr key={p.id}>
                  <td>{p.scheduledDate}</td>
                  <td>
                    <ChefHat size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    <strong>{recipe?.name || p.recipeId}</strong>
                  </td>
                  <td>{p.meal}</td>
                  <td>{p.plannedPortions} / {p.actualPortions || '-'}</td>
                  <td>{p.leftoverPortions} / {p.wastePortions}</td>
                  <td>{rupiah(p.consumedCost)}</td>
                  <td>
                    <span className={`badge ${p.status === 'completed' ? 'green' : 'amber'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td>
                    {p.status !== 'completed' && p.status !== 'cancelled' && canWrite && (
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        {p.status === 'scheduled' && (
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={async () => {
                              if (!repo) return;
                              refreshState(await repo.updateProductionStatus(p.id, 'in_progress', currentUser));
                              notify('Produksi dimulai');
                            }}
                          >
                            Mulai
                          </button>
                        )}
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleComplete(p.id, p.plannedPortions)}
                        >
                          <CheckCircle2 size={14} /> Selesaikan
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            if (!repo) return;
                            refreshState(await repo.updateProductionStatus(p.id, 'cancelled', currentUser));
                            notify('Produksi dibatalkan');
                          }}
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {db.productions.length === 0 && (
              <tr>
                <td colSpan={8} className="muted">Belum ada jadwal produksi.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
