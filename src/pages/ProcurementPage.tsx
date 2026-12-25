import React, { useState } from 'react';
import { CheckCircle2, Plus, ShoppingCart, Truck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { createId, localDateISO, rupiah } from '../services/units';
import type { PurchaseOrderItem, Unit } from '../types';

export function ProcurementPage() {
  const { db, repo, currentUser, can, notify, refreshState } = useApp();
  const [tab, setTab] = useState<'orders' | 'suppliers' | 'shopping'>('orders');
  const canWrite = can('procurement:write');

  // Supplier form
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCat, setSupCat] = useState('Bahan Segar');

  // PO form
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poItems, setPoItems] = useState<PurchaseOrderItem[]>([]);
  const [recordExpense, setRecordExpense] = useState(true);

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !supName.trim()) return;
    const next = await repo.upsertSupplier(
      {
        id: createId(),
        name: supName.trim(),
        contact: supContact.trim(),
        phone: supPhone.trim(),
        category: supCat.trim(),
        leadTimeDays: 1,
      },
      currentUser
    );
    refreshState(next);
    setSupName('');
    setSupContact('');
    setSupPhone('');
    notify('Supplier ditambahkan');
  };

  const addPoLine = () => {
    const first = db.ingredients[0];
    if (!first) {
      notify('Tambahkan bahan baku terlebih dahulu');
      return;
    }
    setPoItems((prev) => [
      ...prev,
      { ingredientId: first.id, quantity: 1, unit: first.unit, unitCost: first.defaultCostPerUnit || 0 },
    ]);
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !poSupplierId || poItems.length === 0) return;
    const today = localDateISO();
    const totalAmount = poItems.reduce((s, i) => s + i.quantity * i.unitCost, 0);
    const next = await repo.createPurchaseOrder(
      {
        id: createId(),
        poNumber: `PO-${today.replace(/-/g, '')}-${db.purchaseOrders.length + 1}`,
        supplierId: poSupplierId,
        orderDate: today,
        status: 'ordered',
        items: poItems,
        totalAmount,
        recordAsExpense: recordExpense,
      },
      currentUser
    );
    refreshState(next);
    setPoItems([]);
    notify('Purchase Order dibuat');
  };

  const handleReceivePo = async (poId: string) => {
    if (!repo) return;
    const next = await repo.receivePurchaseOrder(poId, currentUser);
    refreshState(next);
    notify('PO diterima dan batch FIFO dibuat');
  };

  return (
    <div className="stack">
      <div className="tabs">
        <button className={`tab-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
          Purchase Orders ({db.purchaseOrders.length})
        </button>
        <button className={`tab-btn ${tab === 'suppliers' ? 'active' : ''}`} onClick={() => setTab('suppliers')}>
          Supplier ({db.suppliers.length})
        </button>
        <button className={`tab-btn ${tab === 'shopping' ? 'active' : ''}`} onClick={() => setTab('shopping')}>
          Daftar Belanja ({db.shoppingList.length})
        </button>
      </div>

      {tab === 'orders' && (
        <div className="stack">
          {canWrite && (
            <form onSubmit={handleCreatePo} className="glass-panel card-pad stack">
              <div className="row-between">
                <h3>Buat Purchase Order</h3>
                <button type="button" className="btn btn-outline btn-sm" onClick={addPoLine}>
                  <Plus size={14} /> Tambah Item PO
                </button>
              </div>
              <div className="grid-2">
                <label className="field">
                  Supplier
                  <select className="select" value={poSupplierId} onChange={(e) => setPoSupplierId(e.target.value)} required>
                    <option value="">Pilih supplier...</option>
                    {db.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field" style={{ alignSelf: 'end' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={recordExpense}
                      onChange={(e) => setRecordExpense(e.target.checked)}
                    />
                    Catat sebagai arus kas pembelian stok saat diterima
                  </span>
                </label>
              </div>

              {poItems.map((item, idx) => (
                <div key={idx} className="grid-3">
                  <select
                    className="select"
                    value={item.ingredientId}
                    onChange={(e) =>
                      setPoItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, ingredientId: e.target.value } : x))
                      )
                    }
                  >
                    {db.ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name}
                      </option>
                    ))}
                  </select>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={item.quantity}
                      onChange={(e) =>
                        setPoItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x))
                        )
                      }
                    />
                    <select
                      className="select"
                      value={item.unit}
                      onChange={(e) =>
                        setPoItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value as Unit } : x))
                        )
                      }
                    >
                      <option value="kg">kg</option>
                      <option value="gram">gram</option>
                      <option value="liter">liter</option>
                      <option value="ml">ml</option>
                      <option value="pcs">pcs</option>
                      <option value="pack">pack</option>
                    </select>
                  </div>
                  <input
                    className="input"
                    type="number"
                    placeholder="Harga satuan"
                    value={item.unitCost}
                    onChange={(e) =>
                      setPoItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, unitCost: Number(e.target.value) } : x))
                      )
                    }
                  />
                </div>
              ))}

              {poItems.length > 0 && (
                <div className="row-between">
                  <strong>
                    Total PO: {rupiah(poItems.reduce((s, i) => s + i.quantity * i.unitCost, 0))}
                  </strong>
                  <button type="submit" className="btn btn-primary">
                    Buat PO
                  </button>
                </div>
              )}
            </form>
          )}

          <div className="glass-panel card-pad table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>No. PO</th>
                  <th>Supplier</th>
                  <th>Tanggal</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {db.purchaseOrders.map((po) => {
                  const sup = db.suppliers.find((s) => s.id === po.supplierId);
                  return (
                    <tr key={po.id}>
                      <td><strong>{po.poNumber}</strong></td>
                      <td>{sup?.name || po.supplierId}</td>
                      <td>{po.orderDate}</td>
                      <td>{rupiah(po.totalAmount)}</td>
                      <td>
                        <span className={`badge ${po.status === 'received' ? 'green' : 'amber'}`}>
                          {po.status}
                        </span>
                      </td>
                      <td>
                        {po.status !== 'received' && canWrite && (
                          <button className="btn btn-primary btn-sm" onClick={() => handleReceivePo(po.id)}>
                            <CheckCircle2 size={14} /> Terima Barang
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {db.purchaseOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted">Belum ada Purchase Order.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="stack">
          {canWrite && (
            <form onSubmit={handleAddSupplier} className="glass-panel card-pad grid-3">
              <label className="field">
                Nama Supplier
                <input className="input" value={supName} onChange={(e) => setSupName(e.target.value)} required />
              </label>
              <label className="field">
                Kontak Person
                <input className="input" value={supContact} onChange={(e) => setSupContact(e.target.value)} />
              </label>
              <label className="field">
                No. Telepon
                <input className="input" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} />
              </label>
              <label className="field">
                Kategori
                <input className="input" value={supCat} onChange={(e) => setSupCat(e.target.value)} />
              </label>
              <div style={{ display: 'flex', alignItems: 'end' }}>
                <button type="submit" className="btn btn-primary">
                  <Truck size={15} /> Tambah Supplier
                </button>
              </div>
            </form>
          )}
          <div className="grid-2">
            {db.suppliers.map((s) => (
              <div key={s.id} className="glass-panel card-pad">
                <h3>{s.name}</h3>
                <div className="muted">{s.category} · {s.contact} · {s.phone}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'shopping' && (
        <div className="glass-panel card-pad stack">
          <div className="row-between">
            <h3><ShoppingCart size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />Daftar Belanja Otomatis</h3>
            <span className="muted">Diperbarui otomatis saat stok berada di bawah minimum</span>
          </div>
          {db.shoppingList.length === 0 ? (
            <p className="muted">Semua stok bahan di atas batas minimum.</p>
          ) : (
            db.shoppingList.map((item) => {
              const ing = db.ingredients.find((i) => i.id === item.ingredientId);
              return (
                <label key={item.id} className="row-between" style={{ cursor: 'pointer' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={async () => {
                        if (!repo) return;
                        refreshState(await repo.toggleShoppingItem(item.id, currentUser));
                      }}
                    />
                    <span style={{ textDecoration: item.checked ? 'line-through' : 'none', opacity: item.checked ? 0.6 : 1 }}>
                      {ing?.name || item.ingredientId}
                    </span>
                  </span>
                  <span className="badge amber">Butuh {item.neededQty} {item.unit}</span>
                </label>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
