import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';

export function AnimatedCounter({
  value,
  format,
}: {
  value: number;
  format: (n: number) => string;
}) {
  const { db } = useApp();
  const [display, setDisplay] = useState(value);

  const reduced =
    db.appearance.reducedMotion ||
    (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (reduced || typeof requestAnimationFrame === 'undefined') {
      return;
    }
    const start = display;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 360;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(start + diff * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  return <span className="tabular">{format(reduced ? value : display)}</span>;
}
