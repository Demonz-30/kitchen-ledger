import React, { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_LABELS } from '../services/auth';

export function AuthGate() {
  const { db, setupOwner, loginWithPin, redeemInvitation } = useApp();
  const hasUsers = db.users.length > 0;

  const [mode, setMode] = useState<'login' | 'invite'>('login');
  const [name, setName] = useState('Pengelola Dapur');
  const [selectedUserId, setSelectedUserId] = useState(db.users[0]?.id || '');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [invitePin, setInvitePin] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const effectiveUserId = selectedUserId || db.users[0]?.id || '';

  const switchMode = (next: 'login' | 'invite') => {
    setMode(next);
    setError('');
    setPin('');
    setInvitePin('');
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (pin.trim().length < 4) {
      setError('PIN minimal 4 digit.');
      return;
    }
    setBusy(true);
    try {
      await setupOwner(name, pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun Owner');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const ok = await loginWithPin(effectiveUserId, pin);
      if (!ok) setError('PIN salah atau akun tidak aktif.');
    } finally {
      setBusy(false);
    }
  };

  const handleRedeemInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!inviteCode.trim()) {
      setError('Kode undangan wajib diisi.');
      return;
    }
    if (!inviteName.trim()) {
      setError('Nama anggota wajib diisi.');
      return;
    }
    if (invitePin.trim().length < 4) {
      setError('PIN minimal 4 digit.');
      return;
    }
    setBusy(true);
    try {
      const result = await redeemInvitation(inviteCode, inviteName, invitePin);
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const inviteForm = (
    <form onSubmit={handleRedeemInvite} className="stack">
      <div>
        <p className="eyebrow">GABUNG TIM LOKAL</p>
        <h2>Tukar Kode Undangan</h2>
        <p className="muted">Kode hanya berlaku sekali dan sesuai masa berlakunya.</p>
      </div>
      <label className="field">
        Kode Undangan
        <input
          className="input"
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value)}
          placeholder="KL-XXXX-XXXX"
          autoCapitalize="characters"
          autoComplete="off"
          required
        />
      </label>
      <label className="field">
        Nama Anggota
        <input
          className="input"
          value={inviteName}
          onChange={(e) => setInviteName(e.target.value)}
          required
        />
      </label>
      <label className="field">
        PIN Baru (minimal 4 digit)
        <input
          className="input"
          type="password"
          inputMode="numeric"
          value={invitePin}
          onChange={(e) => setInvitePin(e.target.value)}
          placeholder="PIN baru"
          required
        />
      </label>
      {error && <span className="badge red">{error}</span>}
      <button className="btn btn-primary" type="submit" disabled={busy}>
        <KeyRound size={16} /> {busy ? 'Memproses...' : 'Gabung dengan Undangan'}
      </button>
      {hasUsers && (
        <button type="button" className="btn btn-outline" onClick={() => switchMode('login')}>
          Kembali ke Login
        </button>
      )}
    </form>
  );

  return (
    <div className="modal-backdrop">
      <div className="glass-panel modal-card" style={{ maxWidth: 440 }}>
        <div className="row-between" style={{ marginBottom: '1rem' }}>
          <div className="brand" style={{ padding: 0 }}>
            <div
              className="brandmark"
              aria-hidden="true"
              data-startup-logo-target=""
              data-startup-logo-kind="brandmark"
            >
              <img src="/branding/kitchen-ledger-symbol-transparent.png" alt="" className="brandmark-symbol" />
            </div>
            <div>
              <div className="brand-title">KITCHEN LEDGER</div>
              <div className="brand-sub">OFFLINE OPERATIONS</div>
            </div>
          </div>
          <span className="badge">
            <ShieldCheck size={14} /> Local Auth
          </span>
        </div>

        {mode === 'invite' ? (
          inviteForm
        ) : !hasUsers ? (
          <>
            <form onSubmit={handleSetup} className="stack">
              <div>
                <p className="eyebrow">INISIALISASI PERANGKAT</p>
                <h2>Buat Akun Owner</h2>
                <p className="muted">Semua data dan kredensial tersimpan lokal di perangkat Anda.</p>
              </div>
              <label className="field">
                Nama Owner
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                PIN Akses (minimal 4 digit)
                <input
                  className="input"
                  type="password"
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••"
                  required
                />
              </label>
              {error && <span className="badge red">{error}</span>}
              <button className="btn btn-primary" type="submit" disabled={busy}>
                <UserPlus size={16} /> {busy ? 'Menyimpan...' : 'Aktifkan Kitchen Ledger'}
              </button>
            </form>
            {db.invitations && db.invitations.length > 0 && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ marginTop: '0.75rem', width: '100%' }}
                onClick={() => switchMode('invite')}
              >
                <KeyRound size={15} /> Punya Kode Undangan?
              </button>
            )}
          </>
        ) : (
          <form onSubmit={handleLogin} className="stack">
            <div>
              <p className="eyebrow">AUTENTIKASI LOKAL</p>
              <h2>Masuk ke Dapur</h2>
            </div>
            <label className="field">
              Pilih Pengguna
              <select
                className="select"
                value={effectiveUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
              >
                {db.users
                  .filter((u) => u.active)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({ROLE_LABELS[u.role]})
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              PIN
              <input
                className="input"
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Masukkan PIN"
                autoFocus
                required
              />
            </label>
            {error && <span className="badge red">{error}</span>}
            <button className="btn btn-primary" type="submit" disabled={busy}>
              <Lock size={16} /> {busy ? 'Memverifikasi...' : 'Masuk'}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => switchMode('invite')}>
              <KeyRound size={15} /> Punya Kode Undangan?
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
