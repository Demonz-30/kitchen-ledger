import React, { useState } from 'react';
import { Barcode, ClipboardCheck, PackagePlus, Plus, Trash2 } from 'lucide-react';
import { BarcodeModal } from '../components/BarcodeModal';
import { useApp } from '../context/AppContext';
import { lookupBarcode } from '../services/barcode';
import {
  getExpiringBatches,
  getIngredientStock,
  getIngredientValuation,
  getTotalInventoryValuation,
} from '../services/inventory';
import { createId, formatQuantity, localDateISO, rupiah } from '../services/units';
import type { Ingredient, Unit } from '../types';

export function InventoryPage() {
  const { db, repo, currentUser, can, notify, refreshState } = useApp();
  const [tab, setTab] = useState<'ingredients' | 'batches' | 'movements' | 'opname'>('ingredients');
  const [search, setSearch] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  // New ingredient form
  const [showAddIng, setShowAddIng] = useState(false);
  const [ingName, setIngName] = useState('');
  const [ingCat, setIngCat] = useState('Bahan Pokok');
  const [ingUnit, setIngUnit] = useState<Unit>('kg');
  const [ingMin, setIngMin] = useState('5');
  const [ingCost, setIngCost] = useState('15000');
  const [ingBarcode, setIngBarcode] = useState('');
  const [ingAllergens, setIngAllergens] = useState('');

  // Add batch form
  const [batchIngId, setBatchIngId] = useState('');
  const [batchQty, setBatchQty] = useState('');
  const [batchCost, setBatchCost] = useState('');
  const [batchExpiry, setBatchExpiry] = useState('');

  // Stock opname counts
  const [opnameCounts, setOpnameCounts] = useState<Record<string, string>>({});
  const [opnameNote, setOpnameNote] = useState('');

  const canWrite = can('inventory:write');
  const totalVal = getTotalInventoryValuation(db.batches);
  const expiring = getExpiringBatches(db.batches, 5);

  const filteredIngredients = db.ingredients.filter(
    (i) =>
      i.name.toLowerCase().includes(search.toLowerCase()) ||
      i.category.toLowerCase().includes(search.toLowerCase()) ||
      (i.barcode || '').toLowerCase().includes(search.toLowerCase())
  );

  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !canWrite || !ingName.trim()) return;
    const ing: Ingredient = {
      id: createId(),
      name: ingName.trim(),
      category: ingCat.trim() || 'Umum',
      unit: ingUnit,
      minStock: Math.max(0, Number(ingMin) || 0),
      defaultCostPerUnit: Math.max(0, Number(ingCost) || 0),
      barcode: ingBarcode.trim() || undefined,
      allergens: ingAllergens
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      updatedAt: new Date().toISOString(),
    };
    const next = await repo.upsertIngredient(ing, currentUser);
    refreshState(next);
    setIngName('');
    setIngBarcode('');
    setIngAllergens('');
    setShowAddIng(false);
    notify(`Bahan "${ing.name}" ditambahkan`);
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !canWrite || !batchIngId) return;
    const qty = Number(batchQty);
    const cost = Number(batchCost);
    if (!Number.isFinite(qty) || qty <= 0) return;
    const today = localDateISO();
    const next = await repo.addBatch(
      {
        id: createId(),
        ingredientId: batchIngId,
        batchCode: `B-${today.replace(/-/g, '')}-${Math.floor(Math.random() * 90 + 10)}`,
        quantityInitial: qty,
        quantityRemaining: qty,
        unitCost: Math.max(0, cost || 0),
        receivedDate: today,
        expiryDate: batchExpiry || undefined,
      },
      currentUser
    );
    refreshState(next);
    setBatchQty('');
    setBatchCost('');
    setBatchExpiry('');
    notify('Batch stok masuk dicatat');
  };

  const handleWasteAdjust = async (ing: Ingredient, type: 'waste' | 'adjustment') => {
    if (!repo || !canWrite) return;
    const raw = window.prompt(
      type === 'waste'
        ? `Jumlah waste untuk ${ing.name} (${ing.unit}):`
        : `Penyesuaian stok (+/-) untuk ${ing.name} (${ing.unit}):`
    );
    if (!raw) return;
    const num = Number(raw);
    if (!Number.isFinite(num) || num === 0) return;
    const delta = type === 'waste' ? -Math.abs(num) : num;
    const next = await repo.adjustStock(ing.id, delta, type, `${type} manual`, currentUser);
    refreshState(next);
    notify('Stok berhasil diperbarui');
  };

  const handleRunOpname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !canWrite) return;
    const parsed: Record<string, number> = {};
    for (const [k, v] of Object.entries(opnameCounts)) {
      if (v.trim() !== '' && Number.isFinite(Number(v))) {
        parsed[k] = Number(v);
      }
    }
    if (Object.keys(parsed).length === 0) {
      notify('Isi minimal satu jumlah aktual opname');
      return;
    }
    const next = await repo.runOpname(parsed, opnameNote, currentUser);
    refreshState(next);
    setOpnameCounts({});
    setOpnameNote('');
    notify('Stock opname berhasil disimpan');
  };

  const handleBarcode = (code: string) => {
    setScannerOpen(false);
    const match = lookupBarcode(code, db.ingredients, db.recipes);
    if (match?.kind === 'ingredient') {
      setSearch(match.item.name);
      notify(`Ditemukan bahan: ${match.item.name}`);
    } else {
      setSearch(code);
      notify(`Kode ${code} tidak cocok dengan bahan; difilter pada pencarian.`);
    }
  };

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <span className="badge">Total Valuasi FIFO: {rupiah(totalVal)}</span>{' '}
          {expiring.length > 0 && (
            <span className="badge amber">{expiring.length} batch mendekati kedaluwarsa</span>
          )}
        </div>
        <div className="header-actions">
          <button className="btn btn-outline" onClick={() => setScannerOpen(true)}>
            <Barcode size={16} /> Scan Barcode
          </button>
          {canWrite && (
            <button className="btn btn-primary" onClick={() => setShowAddIng((v) => !v)}>
              <Plus size={16} /> Bahan Baru
            </button>
          )}
        </div>
      </div>

      {showAddIng && (
        <form onSubmit={handleAddIngredient} className="glass-panel card-pad grid-3">
          <label className="field">
            Nama Bahan
            <input className="input" value={ingName} onChange={(e) => setIngName(e.target.value)} required />
          </label>
          <label className="field">
            Kategori
            <input className="input" value={ingCat} onChange={(e) => setIngCat(e.target.value)} />
          </label>
          <label className="field">
            Satuan Dasar
            <select className="select" value={ingUnit} onChange={(e) => setIngUnit(e.target.value as Unit)}>
              <option value="kg">kg</option>
              <option value="gram">gram</option>
              <option value="liter">liter</option>
              <option value="ml">ml</option>
              <option value="pcs">pcs</option>
              <option value="pack">pack</option>
            </select>
          </label>
          <label className="field">
            Stok Minimum
            <input className="input" type="number" step="0.01" value={ingMin} onChange={(e) => setIngMin(e.target.value)} />
          </label>
          <label className="field">
            Harga Standar / Satuan (Rp)
            <input className="input" type="number" value={ingCost} onChange={(e) => setIngCost(e.target.value)} />
          </label>
          <label className="field">
            Barcode / SKU
            <input className="input" value={ingBarcode} onChange={(e) => setIngBarcode(e.target.value)} />
          </label>
          <label className="field">
            Alergen (pisahkan koma)
            <input className="input" value={ingAllergens} onChange={(e) => setIngAllergens(e.target.value)} placeholder="Kacang, Susu" />
          </label>
          <div style={{ display: 'flex', alignItems: 'end', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary">Simpan Bahan</button>
          </div>
        </form>
      )}

      <div className="tabs">
        <button className={`tab-btn ${tab === 'ingredients' ? 'active' : ''}`} onClick={() => setTab('ingredients')}>
          Bahan Baku ({db.ingredients.length})
        </button>
        <button className={`tab-btn ${tab === 'batches' ? 'active' : ''}`} onClick={() => setTab('batches')}>
          Batch FIFO ({db.batches.filter((b) => b.quantityRemaining > 0).length})
        </button>
        <button className={`tab-btn ${tab === 'movements' ? 'active' : ''}`} onClick={() => setTab('movements')}>
          Mutasi Stok ({db.movements.length})
        </button>
        <button className={`tab-btn ${tab === 'opname' ? 'active' : ''}`} onClick={() => setTab('opname')}>
          Stock Opname
        </button>
      </div>

      {tab === 'ingredients' && (
        <div className="glass-panel card-pad stack">
          <div className="toolbar">
            <input
              className="input"
              placeholder="Cari nama bahan, kategori, atau barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bahan</th>
                  <th>Kategori</th>
                  <th>Stok</th>
                  <th>Min</th>
                  <th>Valuasi FIFO</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredIngredients.map((ing) => {
                  const stock = getIngredientStock(db.batches, ing.id);
                  const val = getIngredientValuation(db.batches, ing.id);
                  return (
                    <tr key={ing.id}>
                      <td>
                        <strong>{ing.name}</strong>
                        {ing.barcode && <div className="muted">SKU: {ing.barcode}</div>}
                      </td>
                      <td>{ing.category}</td>
                      <td>
                        <span className={`badge ${stock <= ing.minStock ? 'amber' : 'green'}`}>
                          {formatQuantity(stock)} {ing.unit}
                        </span>
                      </td>
                      <td>{formatQuantity(ing.minStock)} {ing.unit}</td>
                      <td>{rupiah(val)}</td>
                      <td>
                        {canWrite && (
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button className="btn btn-outline btn-sm" onClick={() => handleWasteAdjust(ing, 'adjustment')}>
                              Sesuaikan
                            </button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleWasteAdjust(ing, 'waste')}>
                              <Trash2 size={13} /> Waste
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredIngredients.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted">Belum ada bahan baku.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'batches' && (
        <div className="stack">
          {canWrite && db.ingredients.length > 0 && (
            <form onSubmit={handleAddBatch} className="glass-panel card-pad grid-3">
              <label className="field">
                Bahan
                <select className="select" value={batchIngId} onChange={(e) => setBatchIngId(e.target.value)} required>
                  <option value="">Pilih bahan...</option>
                  {db.ingredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.unit})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Jumlah Masuk
                <input className="input" type="number" step="0.01" value={batchQty} onChange={(e) => setBatchQty(e.target.value)} required />
              </label>
              <label className="field">
                Harga Satuan (Rp)
                <input className="input" type="number" value={batchCost} onChange={(e) => setBatchCost(e.target.value)} required />
              </label>
              <label className="field">
                Tanggal Kedaluwarsa
                <input className="input" type="date" value={batchExpiry} onChange={(e) => setBatchExpiry(e.target.value)} />
              </label>
              <div style={{ display: 'flex', alignItems: 'end' }}>
                <button type="submit" className="btn btn-primary">
                  <PackagePlus size={16} /> Tambah Batch
                </button>
              </div>
            </form>
          )}
          <div className="glass-panel card-pad table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kode Batch</th>
                  <th>Bahan</th>
                  <th>Diterima</th>
                  <th>Kedaluwarsa</th>
                  <th>Sisa</th>
                  <th>Harga/Unit</th>
                </tr>
              </thead>
              <tbody>
                {db.batches.map((b) => {
                  const ing = db.ingredients.find((i) => i.id === b.ingredientId);
                  return (
                    <tr key={b.id}>
                      <td>{b.batchCode}</td>
                      <td>{ing?.name || b.ingredientId}</td>
                      <td>{b.receivedDate}</td>
                      <td>{b.expiryDate || '-'}</td>
                      <td>{formatQuantity(b.quantityRemaining)} / {formatQuantity(b.quantityInitial)} {ing?.unit}</td>
                      <td>{rupiah(b.unitCost)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'movements' && (
        <div className="glass-panel card-pad table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Tipe</th>
                <th>Bahan</th>
                <th>Qty</th>
                <th>Total Nilai</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {db.movements.slice(0, 100).map((m) => {
                const ing = db.ingredients.find((i) => i.id === m.ingredientId);
                return (
                  <tr key={m.id}>
                    <td>{m.date}</td>
                    <td><span className="badge">{m.type}</span></td>
                    <td>{ing?.name || m.ingredientId}</td>
                    <td>{m.quantity > 0 ? `+${formatQuantity(m.quantity)}` : formatQuantity(m.quantity)} {ing?.unit}</td>
                    <td>{rupiah(m.totalCost)}</td>
                    <td>{m.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'opname' && (
        <form onSubmit={handleRunOpname} className="glass-panel card-pad stack">
          <div className="row-between">
            <h3>Stock Opname Fisik</h3>
            {canWrite && (
              <button type="submit" className="btn btn-primary">
                <ClipboardCheck size={16} /> Simpan Opname
              </button>
            )}
          </div>
          <label className="field">
            Catatan Opname
            <input className="input" value={opnameNote} onChange={(e) => setOpnameNote(e.target.value)} placeholder="Contoh: Opname akhir pekan" />
          </label>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bahan</th>
                  <th>Stok Sistem</th>
                  <th>Stok Aktual</th>
                </tr>
              </thead>
              <tbody>
                {db.ingredients.map((ing) => (
                  <tr key={ing.id}>
                    <td>{ing.name} ({ing.unit})</td>
                    <td>{formatQuantity(getIngredientStock(db.batches, ing.id))}</td>
                    <td>
                      <input
                        className="input"
                        style={{ maxWidth: 130 }}
                        type="number"
                        step="0.01"
                        placeholder="Aktual..."
                        value={opnameCounts[ing.id] ?? ''}
                        onChange={(e) =>
                          setOpnameCounts((prev) => ({ ...prev, [ing.id]: e.target.value }))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      )}

      {scannerOpen && <BarcodeModal onDetect={handleBarcode} onClose={() => setScannerOpen(false)} />}
    </div>
  );
}
