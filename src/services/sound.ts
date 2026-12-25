import type { SoundPreset } from '../types';

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioContext && sharedAudioContext.state !== 'closed') return sharedAudioContext;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  sharedAudioContext = new AudioCtx();
  return sharedAudioContext;
}

export function disposeNotificationAudio(): void {
  const ctx = sharedAudioContext;
  sharedAudioContext = null;
  if (ctx && ctx.state !== 'closed') {
    void ctx.close().catch(() => undefined);
  }
}

export function playNotificationSound(preset: SoundPreset = 'chime'): void {
  if (preset === 'none' || typeof window === 'undefined') return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const compressor =
      typeof ctx.createDynamicsCompressor === 'function' ? ctx.createDynamicsCompressor() : null;

    if (preset === 'bell') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.25);
    } else if (preset === 'soft') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.18);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
    }

    gain.gain.setValueAtTime(0.001, now);
    // Keep the signal clearly audible at normal media volume, while the compressor
    // prevents stacked reminder sounds from clipping on small Android speakers.
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    if (compressor) {
      compressor.threshold.setValueAtTime(-18, now);
      compressor.knee.setValueAtTime(12, now);
      compressor.ratio.setValueAtTime(4, now);
      compressor.attack.setValueAtTime(0.003, now);
      compressor.release.setValueAtTime(0.18, now);
    }

    osc.connect(gain);
    if (compressor) {
      gain.connect(compressor);
      compressor.connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
        compressor?.disconnect();
      } catch {
        // Ignore cleanup after context close
      }
    };
    osc.start(now);
    osc.stop(now + 0.34);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
