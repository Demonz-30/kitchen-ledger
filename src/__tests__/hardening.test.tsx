import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StartupIntro } from '../components/StartupIntro';
import { createEmptyDatabase } from '../db/defaults';
import { createLocalUser, verifyUserPin } from '../services/auth';
import { parseBackupFile } from '../services/export';
import { readImageAsDataUrl } from '../services/images';
import type { User } from '../types';

describe('Hardening: startup, credentials, backup validation', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('dismisses the startup overlay even when transitionend never fires', () => {
    vi.useFakeTimers();
    const onTransitionEnd = vi.fn();
    render(<StartupIntro visible={false} reducedMotion={false} onTransitionEnd={onTransitionEnd} />);
    expect(onTransitionEnd).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onTransitionEnd).toHaveBeenCalledTimes(1);
  });

  it('hashes new PINs with PBKDF2 and still verifies legacy SHA-256 users', async () => {
    const user = await createLocalUser('Chef Uji', 'chef', '1234');
    expect(user.pinHash.startsWith('pbkdf2$')).toBe(true);
    expect(await verifyUserPin(user, '1234')).toBe(true);
    expect(await verifyUserPin(user, '9999')).toBe(false);

    const input = `${user.salt}:1234:kitchen-ledger-v4`;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    const legacyHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    const legacy: User = { ...user, pinHash: legacyHash };
    expect(await verifyUserPin(legacy, '1234')).toBe(true);
    expect(await verifyUserPin(legacy, '0000')).toBe(false);
  });

  it('rejects non-object JSON backups', async () => {
    const file = new File(['"not-a-database"'], 'bad.json', { type: 'application/json' });
    await expect(parseBackupFile(file, 'bad.json')).rejects.toThrow('Struktur data backup tidak valid');
    expect(createEmptyDatabase().schemaVersion).toBeGreaterThan(0);
  });

  it('rejects files whose bytes do not match the declared image type', async () => {
    const fakePng = new File(['bukan gambar'], 'fake.png', { type: 'image/png' });
    await expect(readImageAsDataUrl(fakePng)).rejects.toThrow('bukan gambar');
  });
});
