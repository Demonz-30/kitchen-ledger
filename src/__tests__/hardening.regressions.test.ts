import JSZip from 'jszip';
import { afterEach, describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../db/defaults';
import { migrateDatabase } from '../db/migrations';
import { KitchenRepository } from '../db/repository';
import type { StorageAdapter } from '../db/storage';
import { canAssignRole, createLocalUser, verifyUserPin } from '../services/auth';
import { parseBackupFile } from '../services/export';
import { validatePersonalFunding } from '../services/finance';
import { optimizeImageFile, readImageAsDataUrl, validateImageFile } from '../services/images';
import {
  disposeNotificationAudio,
  playNotificationSound,
} from '../services/sound';
import type { InvitationCode, KitchenDatabase } from '../types';

class MemoryAdapter implements StorageAdapter {
  readonly kind = 'indexeddb' as const;
  async init(): Promise<void> {}
  async load(): Promise<KitchenDatabase> {
    return createEmptyDatabase();
  }
  async save(): Promise<void> {}
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function buildBackupZip(
  db: KitchenDatabase,
  manifest: Record<string, unknown>,
  extraFiles: Record<string, string> = {}
): Promise<Blob> {
  const json = JSON.stringify(db);
  const zip = new JSZip();
  zip.file('manifest.json', JSON.stringify({ format: 'kitchen-ledger-backup', ...manifest }));
  zip.file('database.json', json);
  for (const [path, content] of Object.entries(extraFiles)) zip.file(path, content, { base64: true });
  return zip.generateAsync({ type: 'blob' });
}

describe('Hardening regressions: migration, RBAC, invitations, backup, finance, audio', () => {
  afterEach(() => {
    disposeNotificationAudio();
  });

  it('preserves organization, invitations, reminders, and notification prefs during migration', () => {
    const base = createEmptyDatabase();
    const organization = {
      id: 'org-1',
      name: 'Dapur Utama',
      mode: 'culinary' as const,
      ownerId: 'owner-1',
      createdAt: '2026-12-20T00:00:00.000Z',
      identity: { name: 'Dapur Utama', category: 'Katering' },
    };
    const invitation: InvitationCode = {
      id: 'inv-1',
      code: 'KL-ABCD-EFGH',
      role: 'staff',
      createdBy: 'Owner',
      createdAt: '2026-12-20T00:00:00.000Z',
      expiresAt: '2026-12-25T00:00:00.000Z',
      revoked: false,
    };
    const migrated = migrateDatabase({
      ...base,
      schemaVersion: 2,
      organization,
      organizations: [organization],
      activeOrganizationId: 'org-1',
      invitations: [invitation],
      reminders: [
        { id: 'rem-1', title: 'Beli gas', dueDate: '2026-12-26', done: false, createdBy: 'Owner' },
      ],
      notificationPrefs: {
        enabled: false,
        sound: 'bell',
        lowStockAlert: false,
        expiryAlert: true,
        tempAlert: false,
      },
    });

    expect(migrated.organization).toEqual(organization);
    expect(migrated.organizations).toEqual([organization]);
    expect(migrated.activeOrganizationId).toBe('org-1');
    expect(migrated.invitations).toEqual([invitation]);
    expect(migrated.reminders).toHaveLength(1);
    expect(migrated.notificationPrefs).toEqual({
      enabled: false,
      sound: 'bell',
      lowStockAlert: false,
      expiryAlert: true,
      tempAlert: false,
    });
  });

  it('prevents non-owner role escalation when adding or modifying members', async () => {
    const repo = new KitchenRepository(new MemoryAdapter(), createEmptyDatabase());
    const owner = await createLocalUser('Owner', 'owner', '1234');
    await repo.upsertUser(owner, owner);
    const admin = await createLocalUser('Admin', 'admin', '1234');
    await repo.upsertUser(admin, owner);

    expect(canAssignRole('owner', 'owner')).toBe(true);
    expect(canAssignRole('admin', 'owner')).toBe(false);
    expect(canAssignRole('manager', 'owner')).toBe(false);
    expect(canAssignRole('chef', 'staff')).toBe(false);

    const rogueOwner = await createLocalUser('Rogue', 'owner', '1234');
    await expect(repo.upsertUser(rogueOwner, admin)).rejects.toThrow('Owner');
    await expect(repo.upsertUser({ ...owner, name: 'Diubah' }, admin)).rejects.toThrow(
      'izin mengubah'
    );
    await expect(repo.createInvitation('owner', 24, admin)).rejects.toThrow('izin');
    await expect(repo.createInvitation('staff', 24, owner)).resolves.toBeTruthy();
    await expect(repo.createInvitation('staff', 24, admin)).resolves.toBeTruthy();
  });

  it('redeems an invitation exactly once and rejects revoked or expired codes', async () => {
    const repo = new KitchenRepository(new MemoryAdapter(), createEmptyDatabase());
    const owner = await createLocalUser('Owner', 'owner', '1234');
    await repo.upsertUser(owner, owner);

    let db = await repo.createInvitation('staff', 24, owner);
    const code = db.invitations![0].code;
    const redeemed = await repo.redeemInvitation(code, 'Anggota Baru', '5678');
    expect(redeemed.user.role).toBe('staff');
    expect(redeemed.user.name).toBe('Anggota Baru');
    expect(await verifyUserPin(redeemed.user, '5678')).toBe(true);
    expect(redeemed.next.invitations![0].usedBy).toBe(redeemed.user.id);
    expect(redeemed.next.users.some((u) => u.id === redeemed.user.id)).toBe(true);
    await expect(repo.redeemInvitation(code, 'Anggota Kedua', '9999')).rejects.toThrow(
      'tidak valid'
    );

    db = await repo.createInvitation('staff', 1, owner);
    const expiredCode = db.invitations![0].code;
    await expect(
      repo.redeemInvitation(expiredCode, 'Terlambat', '1234', Date.now() + 2 * 3600 * 1000)
    ).rejects.toThrow('kedaluwarsa');

    db = await repo.createInvitation('staff', 24, owner);
    const revoked = db.invitations![0];
    db = await repo.revokeInvitation(revoked.id, owner);
    await expect(repo.redeemInvitation(revoked.code, 'Dicabut', '1234')).rejects.toThrow(
      'tidak valid'
    );
  });

  it('rejects ZIP backups without a checksum, with bad checksums, or with invalid photo data', async () => {
    const db = migrateDatabase([{ id: 'tx-1', type: 'expense', date: '2026-12-20', amount: 1000 }]);
    const noChecksum = await buildBackupZip(db, {});
    await expect(parseBackupFile(noChecksum, 'backup.zip')).rejects.toThrow('checksum');

    const wrongChecksum = await buildBackupZip(db, { checksum: '0'.repeat(64) });
    await expect(parseBackupFile(wrongChecksum, 'backup.zip')).rejects.toThrow('Checksum');

    const photoDb: KitchenDatabase = {
      ...createEmptyDatabase(),
      transactions: [
        {
          id: 'tx-photo',
          type: 'expense',
          date: '2026-12-20',
          amount: 1000,
          note: '',
          photos: ['photos/tx-photo-0.jpg'],
        },
      ],
    };
    const json = JSON.stringify(photoDb);
    const checksum = await sha256Hex(json);
    const badPhotoZip = new JSZip();
    badPhotoZip.file('manifest.json', JSON.stringify({ format: 'kitchen-ledger-backup', checksum }));
    badPhotoZip.file('database.json', json);
    badPhotoZip.file('photos/tx-photo-0.jpg', 'aGVsbG8=', { base64: true });
    const badPhotoBlob = await badPhotoZip.generateAsync({ type: 'blob' });
    await expect(parseBackupFile(badPhotoBlob, 'backup.zip')).rejects.toThrow('bukan gambar');
  });

  it('enforces personal funding and reimbursement invariants', () => {
    const base = {
      funding: 'Gabungan' as const,
      total: 100_000,
      personalAmount: 60_000,
      previousReimbursed: 20_000,
      newReimbursement: 10_000,
    };
    expect(validatePersonalFunding(base)).toBeNull();
    expect(validatePersonalFunding({ ...base, personalAmount: 10_000 })).toContain(
      'lebih kecil dari penggantian'
    );
    expect(validatePersonalFunding({ ...base, newReimbursement: 50_000 })).toContain(
      'melebihi sisa'
    );
    expect(validatePersonalFunding({ ...base, funding: 'Ustadz', personalAmount: 10_000 })).toContain(
      'Ustadz'
    );
    expect(validatePersonalFunding({ ...base, personalAmount: 100_000 })).toContain('Gabungan');
  });

  it('validates image type, signature, size, and safely falls back during optimization', async () => {
    const validPngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const tinyPng = new File([validPngHeader], 'tiny.png', { type: 'image/png' });
    expect(validateImageFile(tinyPng).valid).toBe(true);
    const dataUrl = await optimizeImageFile(tinyPng);
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);

    const oversized = new File(
      [validPngHeader, new Uint8Array(2 * 1024 * 1024)],
      'large.png',
      { type: 'image/png' }
    );
    expect(validateImageFile(oversized)).toEqual({
      valid: false,
      error: 'Ukuran gambar maksimal 2 MB.',
    });
    await expect(readImageAsDataUrl(oversized)).rejects.toThrow('2 MB');

    const wrongSignature = new File([new Uint8Array(12)], 'fake.jpg', { type: 'image/jpeg' });
    expect(validateImageFile(wrongSignature).valid).toBe(true);
    await expect(optimizeImageFile(wrongSignature)).rejects.toThrow('bukan gambar');
  });

  it('reuses one AudioContext and disconnects nodes instead of leaking contexts', () => {
    let instances = 0;
    class FakeAudioContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      constructor() {
        instances += 1;
      }
      createOscillator() {
        return {
          type: 'sine',
          frequency: {
            setValueAtTime: () => undefined,
            exponentialRampToValueAtTime: () => undefined,
          },
          connect: () => undefined,
          disconnect: () => undefined,
          start: () => undefined,
          stop: () => undefined,
          onended: null as null | (() => void),
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: () => undefined,
            exponentialRampToValueAtTime: () => undefined,
          },
          connect: () => undefined,
          disconnect: () => undefined,
        };
      }
      resume() {
        return Promise.resolve();
      }
      close() {
        this.state = 'closed';
        return Promise.resolve();
      }
    }

    const original = window.AudioContext;
    Object.defineProperty(window, 'AudioContext', {
      value: FakeAudioContext,
      configurable: true,
      writable: true,
    });
    try {
      playNotificationSound('chime');
      playNotificationSound('bell');
      expect(instances).toBe(1);
      disposeNotificationAudio();
      playNotificationSound('soft');
      expect(instances).toBe(2);
    } finally {
      disposeNotificationAudio();
      Object.defineProperty(window, 'AudioContext', {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });
});
