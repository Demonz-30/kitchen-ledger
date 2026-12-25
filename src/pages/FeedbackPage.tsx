import React, { useRef, useState } from 'react';
import { Copy, ExternalLink, Mail, MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { localize } from '../i18n';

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
  const { currentUser, notify, page, lang } = useApp();
  const text = (id: string, en: string) => localize(lang, id, en);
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
      return text('Judul masukan minimal 3 karakter.', 'Subject must be at least 3 characters.');
    }
    if (field === 'message' && trimmed.length < 10) {
      return text('Detail masukan minimal 10 karakter.', 'Details must be at least 10 characters.');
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
    notify(text('Masukan tersimpan lokal & siap dikirim', 'Feedback saved locally and ready to send'));
  };

  const copyEntry = async (entry: FeedbackEntry) => {
    const formatted = `[Kitchen Ledger - ${entry.category.toUpperCase()}]\nSubjek: ${entry.subject}\nDari: ${entry.contact}\nWaktu: ${entry.createdAt}\n\n${entry.message}`;
    try {
      await navigator.clipboard?.writeText(formatted);
      notify(text('Teks masukan disalin ke clipboard', 'Feedback copied to clipboard'));
    } catch {
      notify(text('Gagal menyalin teks masukan', 'Could not copy feedback'));
    }
  };

  const deleteEntry = (id: string) => {
    const nextList = entries.filter((item) => item.id !== id);
    setEntries(nextList);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    }
    notify(text('Catatan masukan dihapus', 'Feedback entry deleted'));
  };

  const encodedBody = encodeURIComponent(
    `[Kitchen Ledger Feedback]\nKategori: ${category}\nHalaman: ${page}\nJudul: ${subject.trim() || '-'}\nPesan: ${message.trim() || '-'}`
  );
  const whatsappUrl = `https://wa.me/6289675210655?text=${encodedBody}`;
  const mailtoUrl = `mailto:demonzdev01@gmail.com?subject=${encodeURIComponent(`[Kitchen Ledger] ${subject.trim() || category}`)}&body=${encodedBody}`;

  return (
    <div className="stack feedback-page">
      <section className="glass-panel card-pad stack">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <MessageSquarePlus size={18} />
            <h2 style={{ margin: 0 }}>{text('Kirim Masukan & Laporan', 'Send Feedback & Reports')}</h2>
          </div>
          <span className="badge">{text('Antrean Offline', 'Offline Queue')}</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Aplikasi ini 100% offline. Masukan Anda disimpan secara lokal agar dapat disalin atau dikirim kapan saja saat Anda online.
        </p>

        <form className="stack" onSubmit={handleSubmit} noValidate aria-label={text('Formulir masukan pengguna', 'User feedback form')}>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="fb-category">{text('Kategori', 'Category')}</label>
              <select
                id="fb-category"
                name="category"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
              >
                <option value="feature">{text('Usulan Fitur', 'Feature Request')}</option>
                <option value="uiux">{text('Peningkatan UI/UX', 'UI/UX Improvement')}</option>
                <option value="bug">{text('Laporan Bug', 'Bug Report')}</option>
                <option value="other">{text('Lainnya', 'Other')}</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="fb-contact">{text('Kontak / Nama (Opsional)', 'Contact / Name (Optional)')}</label>
              <input
                id="fb-contact"
                name="contact"
                type="text"
                className="input"
                placeholder={text('Nama atau email Anda', 'Your name or email')}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="fb-subject">
              {text('Judul Masukan', 'Subject')} <span aria-hidden="true">*</span>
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
              placeholder={text('Contoh: Tambah pengingat belanja mingguan', 'Example: Add a weekly shopping reminder')}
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
              {errors.subject || text('Minimal 3 karakter.', 'Minimum 3 characters.')}
            </span>
          </div>

          <div className="field">
            <label htmlFor="fb-message">
              {text('Detail Masukan', 'Details')} <span aria-hidden="true">*</span>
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
              placeholder={text('Jelaskan ide, kendala, atau langkah reproduksi...', 'Describe the idea, issue, or reproduction steps...')}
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
              {errors.message || text('Minimal 10 karakter agar mudah ditindaklanjuti.', 'Minimum 10 characters for follow-up.')}
            </span>
          </div>

          <div className="header-actions">
            <button type="submit" className="btn btn-primary">
              <Send size={15} /> {text('Simpan Masukan', 'Save Feedback')}
            </button>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              <ExternalLink size={15} /> {text('Kirim via WhatsApp', 'Send via WhatsApp')}
            </a>
            <a href={mailtoUrl} className="btn btn-outline">
              <Mail size={15} /> {text('Email Fallback', 'Fallback Email')}
            </a>
          </div>
        </form>
      </section>

      {entries.length > 0 && (
        <section className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>{text('Riwayat Masukan Tersimpan', 'Saved Feedback History')} ({entries.length})</h3>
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
                      <Copy size={13} /> {text('Salin', 'Copy')}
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
