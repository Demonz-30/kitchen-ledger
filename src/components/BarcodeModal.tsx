import React, { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, X } from 'lucide-react';
import { isBarcodeDetectorSupported } from '../services/barcode';

interface BarcodeModalProps {
  onDetect: (code: string) => void;
  onClose: () => void;
}

export function BarcodeModal({ onDetect, onClose }: BarcodeModalProps) {
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!cameraActive) return;
    let stream: MediaStream | null = null;
    let timer: number | null = null;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if (isBarcodeDetectorSupported()) {
          const DetectorCtor = (window as unknown as {
            BarcodeDetector: new (opts?: { formats?: string[] }) => {
              detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
            };
          }).BarcodeDetector;
          const detector = new DetectorCtor({ formats: ['ean_13', 'ean_8', 'code_128', 'qr_code'] });
          timer = window.setInterval(async () => {
            if (!videoRef.current) return;
            try {
              const results = await detector.detect(videoRef.current);
              if (results.length > 0 && results[0].rawValue) {
                onDetect(results[0].rawValue);
              }
            } catch {
              // Ignore frame decode errors
            }
          }, 400);
        } else {
          setCameraError('Browser tidak mendukung BarcodeDetector API; gunakan input manual/scanner USB.');
        }
      } catch {
        setCameraError('Kamera tidak tersedia atau izin ditolak.');
      }
    })();

    return () => {
      if (timer) window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraActive, onDetect]);

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) onDetect(manualCode.trim());
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel modal-card" style={{ maxWidth: 460 }}>
        <div className="row-between" style={{ marginBottom: '1rem' }}>
          <div className="row-between" style={{ gap: '0.5rem' }}>
            <Barcode size={20} />
            <h2>Pemindai Barcode / SKU</h2>
          </div>
          <button className="btn btn-outline btn-sm" onClick={onClose} aria-label="Tutup">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={submitManual} className="stack">
          <label className="field">
            Input Barcode / Scanner USB
            <input
              className="input"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Scan atau ketik kode barcode / SKU..."
              autoFocus
            />
          </label>
          <div className="row-between">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setCameraActive((v) => !v)}
            >
              <Camera size={16} /> {cameraActive ? 'Matikan Kamera' : 'Gunakan Kamera'}
            </button>
            <button type="submit" className="btn btn-primary">
              Cari Kode
            </button>
          </div>
        </form>

        {cameraActive && (
          <div style={{ marginTop: '1rem' }}>
            <video
              ref={videoRef}
              style={{ width: '100%', borderRadius: 12, background: '#000', maxHeight: 240 }}
              muted
              playsInline
            />
          </div>
        )}
        {cameraError && (
          <p className="muted" style={{ marginTop: '0.6rem', color: 'var(--warning)' }}>
            {cameraError}
          </p>
        )}
      </div>
    </div>
  );
}
