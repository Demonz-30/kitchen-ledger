import { Globe, HeartHandshake } from 'lucide-react';
import { useApp } from '../context/AppContext';

function GitHubBrandIcon({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
    </svg>
  );
}

const SUPPORT_ICONS = [
  {
    id: 'support',
    label: 'DEMONZDEV Support',
    url: 'https://demonz-30.github.io/demonzdev-support-page/',
    renderIcon: () => <HeartHandshake size={28} aria-hidden="true" />,
  },
  {
    id: 'github',
    label: 'GitHub',
    url: 'https://github.com/Demonz-30/kitchen-ledger',
    renderIcon: () => <GitHubBrandIcon size={28} />,
  },
  {
    id: 'website',
    label: 'Website',
    url: 'https://demonzdev.my.id',
    renderIcon: () => <Globe size={28} aria-hidden="true" />,
  },
];

export function SupportPage() {
  const { lang } = useApp();
  const isEn = lang === 'en';

  return (
    <div className="stack">
      <section
        className="glass-panel card-pad stack"
        style={{
          position: 'relative',
          overflow: 'hidden',
          gap: '1.15rem',
          background:
            'radial-gradient(ellipse 80% 50% at 50% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 65%), var(--surface-glass)',
          boxShadow: '0 22px 54px rgba(0, 0, 0, 0.36), 0 0 40px color-mix(in srgb, var(--accent) 16%, transparent)',
        }}
      >
        <div className="row-between">
          <img
            src="/branding/kitchen-ledger-logo-transparent.png"
            alt="Kitchen Ledger"
            className="brand-full-logo support-brand-logo"
          />
          <span className="badge green">
            {isEn ? '100% Offline & Ad-Free' : '100% Offline & Bebas Iklan'}
          </span>
        </div>

        <h2 style={{ margin: 0, fontSize: 'clamp(1.35rem, 2.5vw, 1.8rem)' }}>
          Support Independent Development
        </h2>

        <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
          {isEn
            ? 'Kitchen Ledger is crafted independently by DEMONZDEV with a focus on speed, offline reliability, and complete respect for your household and kitchen privacy.'
            : 'Kitchen Ledger dibangun secara independen oleh DEMONZDEV dengan fokus pada kecepatan, keandalan offline, dan privasi penuh untuk dapur serta rumah tangga Anda.'}
        </p>

        <div className="grid-2" style={{ marginTop: '0.25rem' }}>
          <article className="glass-panel card-pad stack" style={{ background: 'var(--surface-input)' }}>
            <strong style={{ fontSize: '0.9rem' }}>
              {isEn ? 'Why Your Support Matters' : 'Mengapa Dukungan Anda Berarti'}
            </strong>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
              {isEn
                ? 'Every contribution helps sustain ongoing maintenance, UI/UX refinements, and new offline-first capabilities without ever introducing ads or trackers.'
                : 'Setiap dukungan membantu keberlanjutan pemeliharaan, penyempurnaan UI/UX, dan pengembangan fitur offline-first tanpa iklan maupun pelacak.'}
            </p>
          </article>

          <article className="glass-panel card-pad stack" style={{ background: 'var(--surface-input)' }}>
            <strong style={{ fontSize: '0.9rem' }}>
              {isEn ? 'Thank You, Supporters' : 'Terima Kasih, Para Pendukung'}
            </strong>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
              {isEn
                ? 'Whether you share feedback, star the repository, or support directly, your encouragement keeps independent software alive and thoughtful.'
                : 'Baik melalui masukan, bintang di repositori, maupun dukungan langsung, apresiasi Anda menjaga perangkat lunak independen tetap hidup dan bermakna.'}
            </p>
          </article>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1.15rem',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '1rem 0 0.5rem',
          }}
        >
          {SUPPORT_ICONS.map((item) => (
            <a
              key={item.id}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={item.label}
              title={item.label}
              className="glass-panel interactive"
              style={{
                width: 68,
                height: 68,
                display: 'grid',
                placeItems: 'center',
                borderRadius: '20px',
                color: 'var(--text-primary)',
                textDecoration: 'none',
              }}
            >
              {item.renderIcon()}
            </a>
          ))}
        </div>

        <p
          className="muted"
          style={{
            margin: 0,
            textAlign: 'center',
            fontStyle: 'italic',
            fontSize: '0.82rem',
          }}
        >
          {isEn
            ? 'Built with care for calm, organized kitchens everywhere.'
            : 'Dibangun dengan sepenuh hati untuk dapur yang rapi, tenang, dan terkelola.'}
        </p>
      </section>
    </div>
  );
}
