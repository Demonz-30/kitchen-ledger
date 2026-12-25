import React, { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  calculateFinancialSummary,
  getTransactionReimbursed,
  validatePersonalFunding,
} from '../services/finance';
import { optimizeImageFile } from '../services/images';
import {
  deleteReceiptIfUnused,
  getTransactionReceiptRefs,
  persistReceipt,
  readReceipt,
} from '../services/receipts';
import {
  createId,
  formatNominalInput,
  formatQuantity,
  localDateISO,
  parseQuantity,
  parseRupiah,
  rupiah,
  unitLabel,
} from '../services/units';
import type { Funding, LegacyItem, Meal, Transaction } from '../types';

const MEALS: Meal[] = ['Makan Pagi', 'Makan Siang', 'Makan Sore', 'Umum'];

export function FinancePage() {
  const { db, repo, currentUser, can, notify, refreshState } = useApp();
  const [tab, setTab] = useState<'ledger' | 'talangan' | 'budgets'>('ledger');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('Semua');
  const [mealFilter, setMealFilter] = useState('Semua');
  const [modalType, setModalType] = useState<'income' | 'expense' | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);

  // Budget form
  const [budgetCat, setBudgetCat] = useState('Bahan Pokok');
  const [budgetLimit, setBudgetLimit] = useState('2000000');

  const canWrite = can('finance:write');
  const fin = calculateFinancialSummary(db);
  const currentMonth = localDateISO().slice(0, 7);

  const filtered = db.transactions
    .filter((t) => {
      if (typeFilter !== 'Semua' && t.type !== typeFilter) return false;
      if (mealFilter !== 'Semua' && t.meal !== mealFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (t.store || '').toLowerCase().includes(q) ||
        (t.source || '').toLowerCase().includes(q) ||
        (t.note || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        (t.items || []).some((i) => i.name.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const handleDelete = async (t: Transaction) => {
    if (!repo || !window.confirm('Hapus transaksi ini?')) return;
    const removedRefs = getTransactionReceiptRefs(t);
    const next = await repo.deleteTransaction(t.id, currentUser);
    refreshState(next);
    const stillUsed = next.transactions.flatMap(getTransactionReceiptRefs);
    await Promise.all(removedRefs.map((ref) => deleteReceiptIfUnused(ref, stillUsed)));
    notify('Transaksi dihapus');
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !budgetCat.trim()) return;
    const next = await repo.upsertBudget(
      {
        id: createId(),
        category: budgetCat.trim(),
        month: currentMonth,
        limitAmount: parseRupiah(budgetLimit),
      },
      currentUser
    );
    refreshState(next);
    notify('Anggaran disimpan');
  };

  return (
    <div className="stack">
      <div className="grid-kpi">
        <div className="glass-panel kpi-card">
          <div>
            <div className="kpi-label">Laba Bersih (Akurat)</div>
            <div className="kpi-value">{rupiah(fin.netProfit)}</div>
          </div>
        </div>
        <div className="glass-panel kpi-card">
          <div>
            <div className="kpi-label">Sisa Uang</div>
            <div className="kpi-value">{rupiah(fin.cashBalance)}</div>
          </div>
        </div>
        <div className="glass-panel kpi-card">
          <div>
            <div className="kpi-label">COGS FIFO (Produksi+Waste)</div>
            <div className="kpi-value">{rupiah(fin.cogs)}</div>
          </div>
        </div>
        <div className="glass-panel kpi-card">
          <div>
            <div className="kpi-label">Sisa Uang (Ustadz/Sponsor)</div>
            <div className="kpi-value">{rupiah(fin.ustadzBalance)}</div>
          </div>
        </div>
      </div>

      <div className="row-between">
        <div className="tabs" style={{ marginBottom: 0 }}>
          <button className={`tab-btn ${tab === 'ledger' ? 'active' : ''}`} onClick={() => setTab('ledger')}>
            Buku Kas ({db.transactions.length})
          </button>
          <button className={`tab-btn ${tab === 'talangan' ? 'active' : ''}`} onClick={() => setTab('talangan')}>
            Talangan ({rupiah(fin.outstandingTotal)})
          </button>
          <button className={`tab-btn ${tab === 'budgets' ? 'active' : ''}`} onClick={() => setTab('budgets')}>
            Anggaran ({db.budgets.length})
          </button>
        </div>

        {canWrite && (
          <div className="header-actions">
            <button
              className="btn btn-outline"
              onClick={() => {
                setEditing(null);
                setModalType('income');
              }}
            >
              <Plus size={16} /> Uang Masuk
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setEditing(null);
                setModalType('expense');
              }}
            >
              <Plus size={16} /> Tambah Belanja
            </button>
          </div>
        )}
      </div>

      {tab === 'ledger' && (
        <div className="glass-panel card-pad stack">
          <div className="toolbar">
            <input
              className="input"
              placeholder="Cari toko, sumber, catatan, atau barang..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select className="select" style={{ maxWidth: 160 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="Semua">Semua jenis</option>
              <option value="income">Pemasukan</option>
              <option value="expense">Pengeluaran</option>
            </select>
            <select className="select" style={{ maxWidth: 160 }} value={mealFilter} onChange={(e) => setMealFilter(e.target.value)}>
              <option value="Semua">Semua waktu</option>
              {MEALS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Transaksi</th>
                  <th>Waktu / Tipe</th>
                  <th>Nominal</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id}>
                    <td>{t.date}</td>
                    <td>
                      <button
                        style={{ fontWeight: 700, textAlign: 'left', color: 'var(--text-primary)' }}
                        onClick={() => setDetailTx(t)}
                      >
                        {t.type === 'income' ? t.source || 'Uang Masuk' : t.store || 'Belanja Dapur'}
                      </button>
                      <div className="muted">{t.note || t.category || ''}</div>
                    </td>
                    <td>
                      {t.type === 'income' ? (
                        <span className="badge green">Pemasukan</span>
                      ) : (
                        <>
                          <span className="badge">{t.meal || 'Umum'}</span>{' '}
                          {t.isInventoryPurchase && <span className="badge blue">Aset Stok</span>}
                        </>
                      )}
                    </td>
                    <td style={{ fontWeight: 700, color: t.type === 'income' ? 'var(--success)' : 'var(--danger)' }}>
                      {t.type === 'income' ? '+' : '-'} {rupiah(t.amount)}
                    </td>
                    <td>
                      {canWrite && t.type !== 'reimbursement' && (
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditing(t);
                              setModalType(t.type as 'income' | 'expense');
                            }}
                          >
                            Edit
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(t)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted">Belum ada transaksi.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'talangan' && (
        <div className="glass-panel card-pad table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Transaksi</th>
                <th>Tanggal</th>
                <th>Talangan</th>
                <th>Diganti</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {db.transactions
                .filter((t) => t.type === 'expense' && (t.personalAmount || 0) > 0)
                .map((t) => {
                  const paid = getTransactionReimbursed(t);
                  const personal = t.personalAmount || 0;
                  return (
                    <tr key={t.id}>
                      <td>{t.store || 'Belanja dapur'}</td>
                      <td>{t.date}</td>
                      <td>{rupiah(personal)}</td>
                      <td>{rupiah(paid)}</td>
                      <td>
                        <span className={`badge ${paid >= personal ? 'green' : paid > 0 ? 'amber' : 'red'}`}>
                          {paid >= personal ? 'Sudah Diganti' : paid > 0 ? 'Diganti Sebagian' : 'Belum Diganti'}
                        </span>
                      </td>
                      <td>
                        {canWrite && (
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditing(t);
                              setModalType('expense');
                            }}
                          >
                            Penggantian
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'budgets' && (
        <div className="stack">
          {canWrite && (
            <form onSubmit={handleAddBudget} className="glass-panel card-pad grid-3">
              <label className="field">
                Kategori ({currentMonth})
                <input className="input" value={budgetCat} onChange={(e) => setBudgetCat(e.target.value)} required />
              </label>
              <label className="field">
                Batas Anggaran (Rp)
                <input className="input" type="number" value={budgetLimit} onChange={(e) => setBudgetLimit(e.target.value)} required />
              </label>
              <div style={{ display: 'flex', alignItems: 'end' }}>
                <button type="submit" className="btn btn-primary">Simpan Anggaran</button>
              </div>
            </form>
          )}
          <div className="grid-2">
            {db.budgets.map((b) => {
              const spent = db.transactions
                .filter((t) => t.type === 'expense' && t.date.startsWith(b.month) && (t.category || '').toLowerCase() === b.category.toLowerCase())
                .reduce((s, t) => s + t.amount, 0);
              const pct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
              return (
                <div key={b.id} className="glass-panel card-pad stack">
                  <div className="row-between">
                    <strong>{b.category} ({b.month})</strong>
                    <span className={`badge ${pct > 100 ? 'red' : pct > 80 ? 'amber' : 'green'}`}>{pct}%</span>
                  </div>
                  <div className="muted">
                    Terpakai {rupiah(spent)} / {rupiah(b.limitAmount)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {modalType && (
        <TransactionFormModal
          type={modalType}
          edit={editing}
          onClose={() => {
            setModalType(null);
            setEditing(null);
          }}
          onSave={async (tx) => {
            if (!repo) return;
            const previousRefs = editing ? getTransactionReceiptRefs(editing) : [];
            const next = await repo.upsertTransaction(tx, currentUser);
            refreshState(next);
            const nextRefs = getTransactionReceiptRefs(tx);
            const removedRefs = previousRefs.filter((ref) => !nextRefs.includes(ref));
            if (removedRefs.length > 0) {
              const stillUsed = next.transactions.flatMap(getTransactionReceiptRefs);
              await Promise.all(removedRefs.map((ref) => deleteReceiptIfUnused(ref, stillUsed)));
            }
            setModalType(null);
            setEditing(null);
            notify('Transaksi berhasil disimpan');
          }}
        />
      )}

      {detailTx && (
        <TransactionDetailModal
          transaction={detailTx}
          otherUsedRefs={db.transactions
            .filter((x) => x.id !== detailTx.id)
            .flatMap(getTransactionReceiptRefs)}
          onClose={() => setDetailTx(null)}
          onUpdate={async (updated) => {
            if (!repo) return;
            const next = await repo.upsertTransaction(updated, currentUser);
            refreshState(next);
            setDetailTx(updated);
            notify('Foto transaksi diperbarui');
          }}
        />
      )}
    </div>
  );
}

function TransactionDetailModal({
  transaction,
  otherUsedRefs,
  onClose,
  onUpdate,
}: {
  transaction: Transaction;
  otherUsedRefs: string[];
  onClose: () => void;
  onUpdate: (t: Transaction) => void;
}) {
  const refs = React.useMemo(
    () => (transaction.photos?.length ? transaction.photos : transaction.photo ? [transaction.photo] : []),
    [transaction.photo, transaction.photos]
  );
  const [views, setViews] = useState<Array<{ ref: string; url: string }>>([]);
  const [large, setLarge] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      const resolved = await Promise.all(refs.map(async (ref) => ({ ref, url: await readReceipt(ref) })));
      if (alive) setViews(resolved.filter((x) => x.url));
    })();
    return () => {
      alive = false;
    };
  }, [refs]);

  const removePhoto = async (ref: string) => {
    const next = refs.filter((x) => x !== ref);
    await deleteReceiptIfUnused(ref, [...next, ...otherUsedRefs]);
    onUpdate({ ...transaction, photo: next[0], photos: next.length ? next : undefined });
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel modal-card stack">
        <div className="row-between">
          <div>
            <p className="eyebrow">DETAIL TRANSAKSI</p>
            <h2>{transaction.store || transaction.source || 'Transaksi'}</h2>
          </div>
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="muted">
          {transaction.date} · {rupiah(transaction.amount)} {transaction.funding ? `· Dana ${transaction.funding}` : ''}
        </div>
        {transaction.items && transaction.items.length > 0 && (
          <div className="stack" style={{ gap: '0.4rem' }}>
            {transaction.items.map((item, i) => (
              <div key={i} className="row-between">
                <span>{item.name}</span>
                <strong>
                  {formatQuantity(item.qty)} {unitLabel(item.unit)} ·{' '}
                  {rupiah(transaction.pricing === 'total' ? item.price : item.qty * item.price)}
                </strong>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          {views.map((v, i) => (
            <div key={v.ref} style={{ position: 'relative', width: 120, height: 120 }}>
              <img
                src={v.url}
                alt={`Nota ${i + 1}`}
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 10, cursor: 'zoom-in' }}
                onClick={() => setLarge(v.url)}
              />
              <button
                className="btn btn-danger btn-sm"
                style={{ position: 'absolute', top: 4, right: 4, padding: 4 }}
                onClick={() => removePhoto(v.ref)}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
        {large && (
          <div className="modal-backdrop" onClick={() => setLarge('')}>
            <img src={large} alt="Nota diperbesar" style={{ maxWidth: '94vw', maxHeight: '90dvh', borderRadius: 12 }} />
          </div>
        )}
      </div>
    </div>
  );
}

function TransactionFormModal({
  type,
  edit,
  onClose,
  onSave,
}: {
  type: 'income' | 'expense';
  edit: Transaction | null;
  onClose: () => void;
  onSave: (t: Transaction) => Promise<void>;
}) {
  const [date, setDate] = useState(edit?.date || localDateISO());
  const [store, setStore] = useState(edit?.store || '');
  const [source, setSource] = useState(edit?.source || '');
  const [note, setNote] = useState(edit?.note || '');
  const [amount, setAmount] = useState(edit?.type === 'income' ? String(edit.amount) : '');
  const [meal, setMeal] = useState<Meal>(edit?.meal || 'Umum');
  const [category, setCategory] = useState(edit?.category || '');
  const [extra, setExtra] = useState(edit?.extra || 0);
  const [isInventoryPurchase, setIsInventoryPurchase] = useState(Boolean(edit?.isInventoryPurchase));
  const [funding, setFunding] = useState<Funding>(edit?.funding || 'Ustadz');
  const [personalAmount, setPersonalAmount] = useState(edit?.personalAmount || 0);
  const previousReimbursed = edit ? getTransactionReimbursed(edit) : 0;
  const [reimbursedAmount, setReimbursedAmount] = useState(0);
  const [reimbursementDate, setReimbursementDate] = useState(edit?.reimbursementDate || '');
  const [items, setItems] = useState<LegacyItem[]>(edit?.items || [{ name: '', qty: 1, unit: 'pcs', price: 0 }]);
  const [qtyText, setQtyText] = useState<string[]>(() =>
    (edit?.items || [{ name: '', qty: 1, unit: 'pcs', price: 0 }]).map((i) => formatQuantity(i.qty))
  );
  const [photos, setPhotos] = useState<string[]>(edit?.photos || (edit?.photo ? [edit.photo] : []));
  const [photoPreviews, setPhotoPreviews] = useState<Array<{ index: number; url: string }>>([]);
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const previews = await Promise.all(
        photos.map(async (ref, index) => ({ index, url: await readReceipt(ref) }))
      );
      if (alive) setPhotoPreviews(previews.filter((item) => item.url));
    })();
    return () => {
      alive = false;
    };
  }, [photos]);

  const total = items.reduce((a, i) => a + i.price, 0) + parseRupiah(extra);

  const addPhotoFiles = async (files: FileList | null) => {
    const list = Array.from(files || []);
    if (list.length === 0) return;
    setPhotoError('');
    const maxPhotos = 8;
    const available = Math.max(0, maxPhotos - photos.length);
    if (available === 0) {
      setPhotoError(`Maksimal ${maxPhotos} foto nota per transaksi.`);
      return;
    }
    const accepted: string[] = [];
    let firstError = '';
    for (const file of list.slice(0, available)) {
      try {
        accepted.push(await optimizeImageFile(file));
      } catch (err) {
        if (!firstError) firstError = err instanceof Error ? err.message : 'Gagal membaca gambar.';
      }
    }
    if (list.length > available) {
      firstError = `Maksimal ${maxPhotos} foto nota per transaksi.`;
    }
    if (accepted.length > 0) {
      setPhotos((prev) => [...prev, ...accepted].slice(0, maxPhotos));
    }
    if (firstError) setPhotoError(firstError);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;

    if (type === 'income') {
      const parsed = parseRupiah(amount);
      if (parsed <= 0) {
        window.alert('Nominal pemasukan harus lebih dari 0.');
        return;
      }
    } else {
      const validItems = items.every(
        (i) => i.name.trim() && Number.isFinite(i.qty) && i.qty > 0 && Number.isFinite(i.price) && i.price >= 0
      );
      if (!validItems) {
        window.alert('Periksa rincian barang: nama, jumlah, dan harga harus valid.');
        return;
      }
      const fundingError = validatePersonalFunding({
        funding,
        total,
        personalAmount,
        previousReimbursed,
        newReimbursement: Number(reimbursedAmount) || 0,
      });
      if (fundingError) {
        window.alert(fundingError);
        return;
      }
    }

    setSaving(true);
    try {
      const txId = edit?.id || createId();
      const storedPhotos =
        type === 'expense' ? await Promise.all(photos.map((p, i) => persistReceipt(p, txId, i))) : [];
      const totalReimbursed = previousReimbursed + Number(reimbursedAmount);

      const tx: Transaction = {
        id: txId,
        type,
        date,
        amount: type === 'income' ? parseRupiah(amount) : total,
        note,
        source: type === 'income' ? source : undefined,
        store: type === 'expense' ? store : undefined,
        meal: type === 'expense' ? meal : undefined,
        category: type === 'expense' ? category : undefined,
        extra: parseRupiah(extra),
        items: type === 'expense' ? items : undefined,
        pricing: type === 'expense' ? 'total' : undefined,
        photo: storedPhotos[0] || undefined,
        photos: type === 'expense' ? storedPhotos : undefined,
        funding: type === 'expense' ? funding : undefined,
        personalAmount: type === 'expense' ? parseRupiah(personalAmount) : undefined,
        reimbursed: type === 'expense' ? totalReimbursed > 0 && totalReimbursed >= personalAmount : undefined,
        reimbursedAmount: type === 'expense' ? totalReimbursed : undefined,
        reimbursementDate: type === 'expense' ? reimbursementDate : undefined,
        reimbursements:
          type === 'expense'
            ? [
                ...(edit?.reimbursements || []),
                ...(Number(reimbursedAmount) > 0
                  ? [
                      {
                        id: createId(),
                        transactionId: txId,
                        date: reimbursementDate || date,
                        amount: Number(reimbursedAmount),
                        note: 'Penggantian talangan',
                      },
                    ]
                  : []),
              ]
            : undefined,
        isInventoryPurchase: type === 'expense' ? isInventoryPurchase : false,
      };
      await onSave(tx);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <form className="glass-panel modal-card stack" onSubmit={handleSubmit}>
        <div className="row-between">
          <h2>{type === 'income' ? 'Tambah Uang Masuk' : 'Tambah Belanja'}</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="grid-2">
          <label className="field">
            Tanggal
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          {type === 'income' ? (
            <>
              <label className="field">
                Nominal (Rp)
                <input
                  className="input"
                  value={formatNominalInput(amount)}
                  onChange={(e) => setAmount(String(parseRupiah(e.target.value)))}
                  placeholder="Rp 0"
                  required
                />
              </label>
              <label className="field">
                Sumber Dana
                <input className="input" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Ustadz / Penjualan" />
              </label>
            </>
          ) : (
            <>
              <label className="field">
                Nama Toko
                <input className="input" value={store} onChange={(e) => setStore(e.target.value)} placeholder="Pasar Wage" />
              </label>
              <label className="field">
                Waktu Makan
                <select className="select" value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
                  {MEALS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                Kategori
                <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Sayur / Operasional" />
              </label>
            </>
          )}
        </div>

        {type === 'expense' && (
          <div className="stack">
            <div className="row-between">
              <strong>Daftar Barang</strong>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setItems((prev) => [...prev, { name: '', qty: 1, unit: 'pcs', price: 0 }]);
                  setQtyText((prev) => [...prev, '1']);
                }}
              >
                <Plus size={14} /> Tambah Item
              </button>
            </div>
            {items.map((item, idx) => (
              <div key={idx} className="item-row">
                <input
                  className="input"
                  placeholder="Nama barang"
                  value={item.name}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                  }
                />
                <input
                  className="input"
                  value={qtyText[idx] ?? formatQuantity(item.qty)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQtyText((prev) => prev.map((q, i) => (i === idx ? val : q)));
                    setItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, qty: parseQuantity(val) } : x))
                    );
                  }}
                />
                <select
                  className="select"
                  value={item.unit}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x)))
                  }
                >
                  <option value="pcs">Pcs</option>
                  <option value="kg">Kg</option>
                  <option value="gram">Gram</option>
                  <option value="liter">Liter</option>
                  <option value="pack">Pack</option>
                </select>
                <input
                  className="input"
                  value={formatNominalInput(item.price)}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, price: parseRupiah(e.target.value) } : x))
                    )
                  }
                />
                {items.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      setItems((prev) => prev.filter((_, i) => i !== idx));
                      setQtyText((prev) => prev.filter((_, i) => i !== idx));
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}

            <div className="grid-2">
              <label className="field">
                Biaya Tambahan
                <input
                  className="input"
                  value={formatNominalInput(extra)}
                  onChange={(e) => setExtra(parseRupiah(e.target.value))}
                />
              </label>
              <label className="field">
                Sumber Dana
                <select
                  className="select"
                  value={funding}
                  onChange={(e) => {
                    const next = e.target.value as Funding;
                    if (next === funding) return;
                    if (next === 'Ustadz') {
                      if (previousReimbursed > 0) return;
                      setFunding(next);
                      setPersonalAmount(0);
                      return;
                    }
                    if (next === 'Pribadi') {
                      if (total > 0 && total < previousReimbursed) return;
                      setFunding(next);
                      setPersonalAmount(total);
                      return;
                    }
                    setFunding(next);
                    if (total <= 0) {
                      setPersonalAmount(0);
                      return;
                    }
                    const midpoint = Math.max(1, Math.round(total / 2));
                    const suggested =
                      personalAmount > 0 && personalAmount < total ? personalAmount : midpoint;
                    setPersonalAmount(Math.min(total, Math.max(previousReimbursed, suggested)));
                  }}
                >
                  <option value="Ustadz" disabled={previousReimbursed > 0}>Ustadz</option>
                  <option value="Pribadi" disabled={total > 0 && total < previousReimbursed}>Pribadi</option>
                  <option value="Gabungan">Gabungan</option>
                </select>
              </label>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
              <input
                type="checkbox"
                checked={isInventoryPurchase}
                onChange={(e) => setIsInventoryPurchase(e.target.checked)}
              />
              Pembelian Stok Gudang (tidak dihitung ganda di Laba Rugi, masuk aset inventaris)
            </label>

            {funding !== 'Ustadz' && (
              <div className="grid-2">
                <label className="field">
                  Nominal Talangan Pribadi
                  <input
                    className="input"
                    value={formatNominalInput(personalAmount)}
                    onChange={(e) => setPersonalAmount(parseRupiah(e.target.value))}
                  />
                </label>
                <label className="field">
                  Penggantian Baru (Sudah: {rupiah(previousReimbursed)})
                  <input
                    className="input"
                    value={formatNominalInput(reimbursedAmount)}
                    onChange={(e) => setReimbursedAmount(parseRupiah(e.target.value))}
                  />
                </label>
                {reimbursedAmount > 0 && (
                  <label className="field">
                    Tanggal Penggantian
                    <input
                      className="input"
                      type="date"
                      value={reimbursementDate}
                      onChange={(e) => setReimbursementDate(e.target.value)}
                    />
                  </label>
                )}
              </div>
            )}

            <div className="row-between">
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => cameraRef.current?.click()}>
                  <Camera size={14} /> Kamera
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => galleryRef.current?.click()}>
                  <ImageIcon size={14} /> Galeri
                </button>
              </div>
              <strong>Total: {rupiah(total)}</strong>
            </div>

            <input
              ref={cameraRef}
              hidden
              type="file"
              accept="image/png,image/jpeg,image/webp"
              capture="environment"
              onChange={(e) => {
                const input = e.currentTarget;
                void addPhotoFiles(input.files);
                input.value = '';
              }}
            />
            <input
              ref={galleryRef}
              hidden
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              onChange={(e) => {
                const input = e.currentTarget;
                void addPhotoFiles(input.files);
                input.value = '';
              }}
            />
            {photoError && <span className="badge red">{photoError}</span>}
            {photoPreviews.length > 0 && (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {photoPreviews.map(({ index, url }) => (
                  <div key={index} style={{ position: 'relative', width: 68, height: 68 }}>
                    <img src={url} alt={`Nota ${index + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} />
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      style={{ position: 'absolute', top: 2, right: 2, padding: 2 }}
                      onClick={() => setPhotos((prev) => prev.filter((_, x) => x !== index))}
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <label className="field">
          Catatan
          <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>

        <div className="row-between" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </div>
  );
}
