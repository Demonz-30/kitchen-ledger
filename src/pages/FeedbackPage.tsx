import React, { useRef, useState } from 'react';
import { Copy, ExternalLink, Mail, MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

type FeedbackCategory = 'bug' | 'feature' | 'uiux' | 'other';

interface FeedbackEntry {
  id: string;
  category: FeedbackCategory;
  subject: string;
  message: string;
  contact: string;
  createdAt: string;
}

const STORAGE_KEY = 'kitchen-ledger-feedback';

function loadSavedFeedback(): FeedbackEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as FeedbackEntry[]) : [];
  } catch {
    return [];
  }
}

export function FeedbackPage() {
  const { currentUser, notify, page } = useApp();
  const [category, setCategory] = useState<FeedbackCategory>('feature');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [errors, setErrors] = useState<{ subject?: string; message?: string }>({});
  const [entries, setEntries] = useState<FeedbackEntry[]>(loadSavedFeedback);

  const subjectRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const validateField = (field: 'subject' | 'message', value: string): string | undefined => {
    const trimmed = value.trim();
    if (field === 'subject' && trimmed.length < 3) {
      return 'Judul masukan minimal 3 karakter.';
    }
    if (field === 'message' && trimmed.length < 10) {
      return 'Detail masukan minimal 10 karakter.';
    }
    return undefined;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subjectErr = validateField('subject', subject);
    const messageErr = validateField('message', message);

    if (subjectErr || messageErr) {
      setErrors({ subject: subjectErr, message: messageErr });
      if (subjectErr) subjectRef.current?.focus();
      else if (messageErr) messageRef.current?.focus();
      return;
    }

    const nextEntry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      category,
      subject: subject.trim(),
      message: message.trim(),
      contact: contact.trim() || currentUser?.name || '-',
      createdAt: new Date().toLocaleString('id-ID'),
    };

    const nextList = [nextEntry, ...entries].slice(0, 20);
    setEntries(nextList);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    }

    setSubject('');
    setMessage('');
    setContact('');
    setErrors({});
    notify('Masukan tersimpan lokal & siap dikirim');
  };

  const copyEntry = async (entry: FeedbackEntry) => {
    const formatted = `[Kitchen Ledger - ${entry.category.toUpperCase()}]\nSubjek: ${entry.subject}\nDari: ${entry.contact}\nWaktu: ${entry.createdAt}\n\n${entry.message}`;
    try {
      await navigator.clipboard?.writeText(formatted);
      notify('Teks masukan disalin ke clipboard');
    } catch {
      notify('Gagal menyalin teks masukan');
    }
  };

  const deleteEntry = (id: string) => {
    const nextList = entries.filter((item) => item.id !== id);
    setEntries(nextList);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    }
    notify('Catatan masukan dihapus');
  };

  const encodedBody = encodeURIComponent(
    `[Kitchen Ledger Feedback]\nKategori: ${category}\nHalaman: ${page}\nJudul: ${subject.trim() || '-'}\nPesan: ${message.trim() || '-'}`
  );
  const whatsappUrl = `https://wa.me/6289675210655?text=${encodedBody}`;
  const mailtoUrl = `mailto:demonzdev01@gmail.com?subject=${encodeURIComponent(`[Kitchen Ledger] ${subject.trim() || category}`)}&body=${encodedBody}`;

  return (
    <div className="stack">
      <section className="glass-panel card-pad stack">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <MessageSquarePlus size={18} />
            <h2 style={{ margin: 0 }}>Kirim Masukan & Laporan</h2>
          </div>
          <span className="badge">Offline Queue</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Aplikasi ini 100% offline. Masukan Anda disimpan secara lokal agar dapat disalin atau dikirim kapan saja saat Anda online.
        </p>

        <form className="stack" onSubmit={handleSubmit} noValidate aria-label="Formulir masukan pengguna">
          <div className="grid-2">
            <div className="field">
              <label htmlFor="fb-category">Kategori</label>
              <select
                id="fb-category"
                name="category"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
              >
                <option value="feature">Usulan Fitur</option>
                <option value="uiux">Peningkatan UI/UX</option>
                <option value="bug">Laporan Bug</option>
                <option value="other">Lainnya</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="fb-contact">Kontak / Nama (Opsional)</label>
              <input
                id="fb-contact"
                name="contact"
                type="text"
                className="input"
                placeholder="Nama atau email Anda"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="fb-subject">
              Judul Masukan <span aria-hidden="true">*</span>
            </label>
            <input
              ref={subjectRef}
              id="fb-subject"
              name="subject"
              type="text"
              className="input"
              required
              minLength={3}
              aria-required="true"
              aria-invalid={Boolean(errors.subject)}
              aria-describedby="fb-subject-help"
              placeholder="Contoh: Tambah pengingat belanja mingguan"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
              }}
              onBlur={(e) => {
                const err = validateField('subject', e.target.value);
                setErrors((prev) => ({ ...prev, subject: err }));
              }}
            />
            <span id="fb-subject-help" className={errors.subject ? 'form-error' : 'muted'} role={errors.subject ? 'alert' : undefined}>
              {errors.subject || 'Minimal 3 karakter.'}
            </span>
          </div>

          <div className="field">
            <label htmlFor="fb-message">
              Detail Masukan <span aria-hidden="true">*</span>
            </label>
            <textarea
              ref={messageRef}
              id="fb-message"
              name="message"
              className="textarea"
              rows={4}
              required
              minLength={10}
              aria-required="true"
              aria-invalid={Boolean(errors.message)}
              aria-describedby="fb-message-help"
              placeholder="Jelaskan ide, kendala, atau langkah reproduksi..."
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
              }}
              onBlur={(e) => {
                const err = validateField('message', e.target.value);
                setErrors((prev) => ({ ...prev, message: err }));
              }}
            />
            <span id="fb-message-help" className={errors.message ? 'form-error' : 'muted'} role={errors.message ? 'alert' : undefined}>
              {errors.message || 'Minimal 10 karakter agar mudah ditindaklanjuti.'}
            </span>
          </div>

          <div className="header-actions">
            <button type="submit" className="btn btn-primary">
              <Send size={15} /> Simpan Masukan
            </button>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              <ExternalLink size={15} /> Kirim via WhatsApp
            </a>
            <a href={mailtoUrl} className="btn btn-outline">
              <Mail size={15} /> Email Fallback
            </a>
          </div>
        </form>
      </section>

      {entries.length > 0 && (
        <section className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>Riwayat Masukan Tersimpan ({entries.length})</h3>
          <div className="stack">
            {entries.map((item) => (
              <article key={item.id} className="glass-panel card-pad stack">
                <div className="row-between">
                  <strong>{item.subject}</strong>
                  <span className="badge">{item.category.toUpperCase()}</span>
                </div>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                  {item.message}
                </p>
                <div className="row-between">
                  <span className="muted">{item.contact} · {item.createdAt}</span>
                  <div className="header-actions">
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => copyEntry(item)}>
                      <Copy size={13} /> Salin
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => deleteEntry(item.id)} aria-label={`Hapus ${item.subject}`}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
