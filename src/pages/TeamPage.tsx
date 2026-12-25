import React, { useState } from 'react';
import { CheckSquare, ClipboardList, Plus, Shield, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_LABELS, createLocalUser } from '../services/auth';
import { createId, localDateISO } from '../services/units';
import type { Checklist, Role } from '../types';

export function TeamPage() {
  const { db, repo, currentUser, can, notify, refreshState } = useApp();
  const [tab, setTab] = useState<'checklists' | 'tasks' | 'team' | 'logs'>('checklists');

  const canManageTeam = can('team:manage');

  // New user
  const [uName, setUName] = useState('');
  const [uRole, setURole] = useState<Role>('staff');
  const [uPin, setUPin] = useState('');

  // New task
  const [tTitle, setTTitle] = useState('');
  const [tRole, setTRole] = useState<Role>('staff');
  const [tPriority, setTPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const handleCreateChecklist = async (type: Checklist['type']) => {
    if (!repo) return;
    const templates: Record<Checklist['type'], { title: string; items: string[] }> = {
      opening: {
        title: 'Checklist Pembukaan Dapur',
        items: ['Cek suhu chiller & freezer', 'Sanitasi meja persiapan', 'Cek stok bahan harian', 'Nyalakan peralatan masak'],
      },
      closing: {
        title: 'Checklist Penutupan Dapur',
        items: ['Simpan & labeli leftover', 'Catat waste harian', 'Bersihkan kompor & lantai', 'Matikan gas & cek suhu chiller'],
      },
      shift: {
        title: 'Checklist Serah Terima Shift',
        items: ['Update status produksi berjalan', 'Verifikasi kebersihan area cuci', 'Catat kebutuhan belanja mendesak'],
      },
    };
    const tpl = templates[type];
    const next = await repo.upsertChecklist(
      {
        id: createId(),
        title: tpl.title,
        type,
        date: localDateISO(),
        items: tpl.items.map((label) => ({ id: createId(), label, done: false })),
      },
      currentUser
    );
    refreshState(next);
    notify(`${tpl.title} dibuat`);
  };

  const toggleChecklistItem = async (checklist: Checklist, itemId: string) => {
    if (!repo) return;
    const updated: Checklist = {
      ...checklist,
      items: checklist.items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              done: !it.done,
              completedBy: !it.done ? currentUser?.name : undefined,
              completedAt: !it.done ? new Date().toISOString().slice(11, 16) : undefined,
            }
          : it
      ),
    };
    const next = await repo.upsertChecklist(updated, currentUser);
    refreshState(next);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !tTitle.trim()) return;
    const next = await repo.upsertTask(
      {
        id: createId(),
        title: tTitle.trim(),
        assignedRole: tRole,
        dueDate: localDateISO(),
        priority: tPriority,
        status: 'todo',
      },
      currentUser
    );
    refreshState(next);
    setTTitle('');
    notify('Tugas ditambahkan');
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo) return;
    try {
      const user = await createLocalUser(uName, uRole, uPin);
      const next = await repo.upsertUser(user, currentUser);
      refreshState(next);
      setUName('');
      setUPin('');
      notify(`Anggota ${user.name} ditambahkan`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menambah anggota');
    }
  };

  return (
    <div className="stack">
      <div className="tabs">
        <button className={`tab-btn ${tab === 'checklists' ? 'active' : ''}`} onClick={() => setTab('checklists')}>
          Checklist Buka/Tutup ({db.checklists.length})
        </button>
        <button className={`tab-btn ${tab === 'tasks' ? 'active' : ''}`} onClick={() => setTab('tasks')}>
          Tugas Tim ({db.tasks.length})
        </button>
        <button className={`tab-btn ${tab === 'team' ? 'active' : ''}`} onClick={() => setTab('team')}>
          Tim & RBAC ({db.users.length})
        </button>
        <button className={`tab-btn ${tab === 'logs' ? 'active' : ''}`} onClick={() => setTab('logs')}>
          Log Aktivitas ({db.auditLogs.length})
        </button>
      </div>

      {tab === 'checklists' && (
        <div className="stack">
          <div className="header-actions">
            <button className="btn btn-primary" onClick={() => handleCreateChecklist('opening')}>
              <Plus size={15} /> Checklist Pembukaan
            </button>
            <button className="btn btn-outline" onClick={() => handleCreateChecklist('closing')}>
              <Plus size={15} /> Checklist Penutupan
            </button>
            <button className="btn btn-outline" onClick={() => handleCreateChecklist('shift')}>
              <Plus size={15} /> Checklist Shift
            </button>
          </div>
          <div className="grid-2">
            {db.checklists.map((cl) => (
              <div key={cl.id} className="glass-panel card-pad stack">
                <div className="row-between">
                  <div>
                    <h3><ClipboardList size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />{cl.title}</h3>
                    <div className="muted">{cl.date}</div>
                  </div>
                  <span className="badge">
                    {cl.items.filter((i) => i.done).length} / {cl.items.length}
                  </span>
                </div>
                {cl.items.map((item) => (
                  <label key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem' }}>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => toggleChecklistItem(cl, item.id)}
                    />
                    <span style={{ textDecoration: item.done ? 'line-through' : 'none', opacity: item.done ? 0.65 : 1 }}>
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="stack">
          <form onSubmit={handleAddTask} className="glass-panel card-pad grid-3">
            <label className="field">
              Judul Tugas
              <input className="input" value={tTitle} onChange={(e) => setTTitle(e.target.value)} required />
            </label>
            <label className="field">
              Untuk Peran
              <select className="select" value={tRole} onChange={(e) => setTRole(e.target.value as Role)}>
                {Object.entries(ROLE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Prioritas
              <select className="select" value={tPriority} onChange={(e) => setTPriority(e.target.value as 'low' | 'medium' | 'high')}>
                <option value="low">Rendah</option>
                <option value="medium">Sedang</option>
                <option value="high">Tinggi</option>
              </select>
            </label>
            <div style={{ display: 'flex', alignItems: 'end' }}>
              <button type="submit" className="btn btn-primary">
                <CheckSquare size={15} /> Tambah Tugas
              </button>
            </div>
          </form>

          <div className="glass-panel card-pad stack">
            {db.tasks.map((task) => (
              <div key={task.id} className="row-between">
                <div>
                  <strong>{task.title}</strong>
                  <div className="muted">{ROLE_LABELS[task.assignedRole]} · {task.dueDate}</div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <span className={`badge ${task.priority === 'high' ? 'red' : 'amber'}`}>{task.priority}</span>
                  <select
                    className="select"
                    style={{ width: 130 }}
                    value={task.status}
                    onChange={async (e) => {
                      if (!repo) return;
                      const next = await repo.upsertTask(
                        { ...task, status: e.target.value as 'todo' | 'in_progress' | 'done' },
                        currentUser
                      );
                      refreshState(next);
                    }}
                  >
                    <option value="todo">Todo</option>
                    <option value="in_progress">Proses</option>
                    <option value="done">Selesai</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'team' && (
        <div className="stack">
          {canManageTeam && (
            <form onSubmit={handleAddUser} className="glass-panel card-pad grid-3">
              <label className="field">
                Nama Anggota
                <input className="input" value={uName} onChange={(e) => setUName(e.target.value)} required />
              </label>
              <label className="field">
                Peran (RBAC)
                <select className="select" value={uRole} onChange={(e) => setURole(e.target.value as Role)}>
                  {Object.entries(ROLE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                PIN (min 4 digit)
                <input className="input" type="password" inputMode="numeric" value={uPin} onChange={(e) => setUPin(e.target.value)} required />
              </label>
              <div style={{ display: 'flex', alignItems: 'end' }}>
                <button type="submit" className="btn btn-primary">
                  <UserPlus size={15} /> Tambah Anggota
                </button>
              </div>
            </form>
          )}
          <div className="grid-2">
            {db.users.map((u) => (
              <div key={u.id} className="glass-panel card-pad row-between">
                <div>
                  <strong>{u.name}</strong>
                  <div className="muted"><Shield size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />{ROLE_LABELS[u.role]}</div>
                </div>
                <span className={`badge ${u.active ? 'green' : 'red'}`}>{u.active ? 'Aktif' : 'Nonaktif'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="glass-panel card-pad table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pengguna</th>
                <th>Aksi</th>
                <th>Entitas</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {db.auditLogs.slice(0, 80).map((log) => (
                <tr key={log.id}>
                  <td>{log.timestamp.slice(0, 19).replace('T', ' ')}</td>
                  <td>{log.userName} ({ROLE_LABELS[log.role]})</td>
                  <td><span className="badge">{log.action}</span></td>
                  <td>{log.entity}</td>
                  <td>{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
