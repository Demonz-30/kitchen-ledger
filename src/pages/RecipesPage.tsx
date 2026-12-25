import React, { useState } from 'react';
import { BookOpen, Plus, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { analyzeRecipeCost } from '../services/recipes';
import { createId, rupiah } from '../services/units';
import type { Recipe, RecipeIngredient, Unit } from '../types';

export function RecipesPage() {
  const { db, repo, currentUser, can, notify, refreshState } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [bookRecipe, setBookRecipe] = useState<Recipe | null>(null);
  const [scaleMultiplier, setScaleMultiplier] = useState(1);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Menu Utama');
  const [portions, setPortions] = useState('10');
  const [prepMin, setPrepMin] = useState('20');
  const [cookMin, setCookMin] = useState('30');
  const [targetMargin, setTargetMargin] = useState('65');
  const [sellingPrice, setSellingPrice] = useState('25000');
  const [stepsText, setStepsText] = useState('');
  const [lines, setLines] = useState<RecipeIngredient[]>([]);

  const canWrite = can('recipes:write');

  const addLine = () => {
    const first = db.ingredients[0];
    if (!first) {
      notify('Tambahkan bahan baku di Inventaris terlebih dahulu');
      return;
    }
    setLines((prev) => [...prev, { ingredientId: first.id, quantity: 1, unit: first.unit }]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !name.trim()) return;
    const ingMap = new Map(db.ingredients.map((i) => [i.id, i]));
    const allergenSet = new Set<string>();
    for (const l of lines) {
      ingMap.get(l.ingredientId)?.allergens.forEach((a) => allergenSet.add(a));
    }

    const recipe: Recipe = {
      id: createId(),
      name: name.trim(),
      category: category.trim() || 'Umum',
      portions: Math.max(1, Number(portions) || 1),
      prepMinutes: Math.max(0, Number(prepMin) || 0),
      cookMinutes: Math.max(0, Number(cookMin) || 0),
      ingredients: lines,
      steps: stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      allergens: Array.from(allergenSet),
      targetMarginPct: Math.min(95, Math.max(10, Number(targetMargin) || 60)),
      sellingPrice: Math.max(0, Number(sellingPrice) || 0),
      updatedAt: new Date().toISOString(),
    };
    const next = await repo.upsertRecipe(recipe, currentUser);
    refreshState(next);
    setName('');
    setLines([]);
    setStepsText('');
    setShowForm(false);
    notify(`Resep "${recipe.name}" disimpan`);
  };

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <p className="eyebrow">MENU ENGINEERING & DIGITAL RECIPE BOOK</p>
          <h2>{db.recipes.length} Resep Terdaftar</h2>
        </div>
        {canWrite && (
          <button className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={16} /> Tambah Resep
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="glass-panel card-pad stack">
          <div className="grid-3">
            <label className="field">
              Nama Resep / Menu
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="field">
              Kategori
              <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} />
            </label>
            <label className="field">
              Hasil Porsi
              <input className="input" type="number" min="1" value={portions} onChange={(e) => setPortions(e.target.value)} />
            </label>
            <label className="field">
              Prep (menit)
              <input className="input" type="number" value={prepMin} onChange={(e) => setPrepMin(e.target.value)} />
            </label>
            <label className="field">
              Masak (menit)
              <input className="input" type="number" value={cookMin} onChange={(e) => setCookMin(e.target.value)} />
            </label>
            <label className="field">
              Target Margin (%)
              <input className="input" type="number" value={targetMargin} onChange={(e) => setTargetMargin(e.target.value)} />
            </label>
            <label className="field">
              Harga Jual / Porsi (Rp)
              <input className="input" type="number" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} />
            </label>
          </div>

          <div className="stack">
            <div className="row-between">
              <strong>Komposisi Bahan</strong>
              <button type="button" className="btn btn-outline btn-sm" onClick={addLine}>
                <Plus size={14} /> Tambah Bahan
              </button>
            </div>
            {lines.map((line, idx) => (
              <div key={idx} className="grid-3">
                <select
                  className="select"
                  value={line.ingredientId}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, ingredientId: e.target.value } : x))
                    )
                  }
                >
                  {db.ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.name} (stok: {ing.unit})
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  value={line.quantity}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x))
                    )
                  }
                />
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <select
                    className="select"
                    value={line.unit}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value as Unit } : x))
                      )
                    }
                  >
                    <option value="gram">gram</option>
                    <option value="kg">kg</option>
                    <option value="ml">ml</option>
                    <option value="liter">liter</option>
                    <option value="tbsp">tbsp</option>
                    <option value="tsp">tsp</option>
                    <option value="pcs">pcs</option>
                    <option value="pack">pack</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <label className="field">
            Langkah Memasak (1 baris per langkah)
            <textarea
              className="textarea"
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              placeholder="1. Panaskan minyak...&#10;2. Tumis bumbu..."
            />
          </label>
          <button type="submit" className="btn btn-primary">
            Simpan Resep
          </button>
        </form>
      )}

      <div className="grid-2">
        {db.recipes.map((recipe) => {
          const analysis = analyzeRecipeCost(recipe, db.ingredients, db.batches);
          return (
            <div key={recipe.id} className="glass-panel card-pad stack">
              <div className="row-between">
                <div>
                  <h3>{recipe.name}</h3>
                  <div className="muted">
                    {recipe.category} · {recipe.portions} porsi · {recipe.prepMinutes + recipe.cookMinutes} mnt
                  </div>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => { setScaleMultiplier(1); setBookRecipe(recipe); }}>
                  <BookOpen size={14} /> Buku Resep
                </button>
              </div>
              <div className="grid-2">
                <div>
                  <div className="muted">Food Cost / Porsi</div>
                  <strong>{rupiah(analysis.costPerPortion)}</strong>
                </div>
                <div>
                  <div className="muted">Harga Jual & Margin</div>
                  <strong>
                    {rupiah(recipe.sellingPrice)} ({analysis.currentMarginPct}%)
                  </strong>
                </div>
              </div>
              <div className="row-between">
                <span className="badge">
                  <Sparkles size={13} /> Rekomendasi ({recipe.targetMarginPct}%): {rupiah(analysis.recommendedPrice)}
                </span>
                {recipe.allergens.length > 0 && (
                  <span className="badge amber">Alergen: {recipe.allergens.join(', ')}</span>
                )}
              </div>
            </div>
          );
        })}
        {db.recipes.length === 0 && (
          <div className="glass-panel card-pad muted">Belum ada resep. Tambahkan resep pertama Anda.</div>
        )}
      </div>

      {bookRecipe && (
        <div className="modal-backdrop">
          <div className="glass-panel modal-card stack">
            <div className="row-between">
              <div>
                <p className="eyebrow">DIGITAL RECIPE BOOK</p>
                <h2>{bookRecipe.name}</h2>
              </div>
              <button className="btn btn-outline btn-sm" aria-label="Tutup Buku Resep" onClick={() => setBookRecipe(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="row-between">
              <div className="muted">
                Porsi: {Math.round(bookRecipe.portions * scaleMultiplier)} · Prep: {bookRecipe.prepMinutes}m · Masak: {bookRecipe.cookMinutes}m
              </div>
              <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                <span className="muted">Skala:</span>
                {[0.5, 1, 2, 5].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`tab-btn ${scaleMultiplier === m ? 'active' : ''}`}
                    style={{ padding: '0.25rem 0.55rem', fontSize: '0.72rem' }}
                    onClick={() => setScaleMultiplier(m)}
                  >
                    {m}x
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3>Bahan-Bahan</h3>
              <ul>
                {bookRecipe.ingredients.map((l, idx) => {
                  const ing = db.ingredients.find((i) => i.id === l.ingredientId);
                  return (
                    <li key={idx}>
                      {ing?.name || l.ingredientId}: {Number((l.quantity * scaleMultiplier).toFixed(2))} {l.unit}
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <h3>Langkah Pembuatan</h3>
              <ol>
                {bookRecipe.steps.map((s, idx) => (
                  <li key={idx} style={{ marginBottom: '0.4rem' }}>
                    {s}
                  </li>
                ))}
                {bookRecipe.steps.length === 0 && <li className="muted">Belum ada instruksi langkah.</li>}
              </ol>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
