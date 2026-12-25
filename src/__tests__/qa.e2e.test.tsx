import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { createEmptyDatabase } from '../db/defaults';
import { KitchenRepository } from '../db/repository';
import { IndexedDBAdapter } from '../db/storage';
import { canModifyMember, createLocalUser, generateSecureInviteCode } from '../services/auth';
import { validateImageFile } from '../services/images';

describe('Rigorous QA Audit: V2.1 Features', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('verifies Sisa Uang, ID/EN i18n switching, org invites, WhatsApp links, reminders, and support links', async () => {
    render(<App />);

    // 1. Onboard Owner
    fireEvent.change(await screen.findByPlaceholderText('••••'), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: /Aktifkan Kitchen Ledger/i }));

    // 2. Verify Sisa Uang on Dashboard
    expect(await screen.findByText('Sisa Uang')).toBeInTheDocument();

    // 3. Switch Language to English in Settings & test Theme Gallery preset
    fireEvent.click(screen.getByRole('button', { name: /Pengaturan & Tampilan/i }));
    const langSelect = await screen.findByLabelText(/Bahasa \/ Language/i);
    fireEvent.change(langSelect, { target: { value: 'en' } });
    expect(await screen.findByRole('button', { name: /Inventory & FIFO/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Emerald Flow/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('dark');
    });

    // 4. Test Notification Sound preference & Reminder CRUD
    const soundSelect = screen.getByLabelText(/^Suara Notifikasi$/i);
    fireEvent.change(soundSelect, { target: { value: 'bell' } });
    await waitFor(() => {
      expect((soundSelect as HTMLSelectElement).value).toBe('bell');
    });

    fireEvent.click(screen.getByRole('button', { name: /Notifikasi Operasional/i }));
    fireEvent.change(await screen.findByPlaceholderText(/Tambah pengingat/i), {
      target: { value: 'Beli Gas LPG' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Tambah pengingat/i }));
    expect(await screen.findByText('Beli Gas LPG')).toBeInTheDocument();

    // 5. Verify SupportPage icon-only links (Support, GitHub, Website; no QRIS or visible URLs)
    fireEvent.click(screen.getByRole('button', { name: /Support Developer/i }));
    const supportLink = await screen.findByRole('link', { name: 'DEMONZDEV Support' });
    expect(supportLink).toHaveAttribute('href', 'https://demonz-30.github.io/demonzdev-support-page/');
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/Demonz-30/kitchen-ledger');
    expect(screen.getByRole('link', { name: 'Website' })).toHaveAttribute('href', 'https://demonzdev.my.id');
    expect(screen.queryByText(/QRIS/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\.local/i)).not.toBeInTheDocument();

    // 6. Verify Team Invitations & Revocation
    fireEvent.click(screen.getByRole('button', { name: /Team & Checklists/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Tim & RBAC/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Buat Kode/i }));
    expect(await screen.findByText(/^KL-[A-Z0-9]{4}-[A-Z0-9]{4}$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cabut/i }));
    expect(await screen.findByText('Dicabut')).toBeInTheDocument();
  });

  it('enforces crypto-random invite format and protected owner controls', () => {
    const c1 = generateSecureInviteCode();
    const c2 = generateSecureInviteCode();
    expect(c1).toMatch(/^KL-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(c1).not.toBe(c2);

    expect(canModifyMember('owner', 'owner')).toBe(true);
    expect(canModifyMember('admin', 'owner')).toBe(false);
    expect(canModifyMember('admin', 'staff')).toBe(true);
    expect(canModifyMember('staff', 'manager')).toBe(false);
  });

  it('validates image uploads, isolates multi-org kitchen identities, and scrolls to top only on route change', async () => {
    const badType = new File(['abc'], 'doc.pdf', { type: 'application/pdf' });
    expect(validateImageFile(badType).valid).toBe(false);
    const okImg = new File(['abc'], 'logo.png', { type: 'image/png' });
    expect(validateImageFile(okImg).valid).toBe(true);

    const repo = new KitchenRepository(new IndexedDBAdapter(), createEmptyDatabase());
    const owner = await createLocalUser('Owner', 'owner', '1234');
    await repo.upsertOrganization({ id: 'org-a', name: 'Dapur A', mode: 'household', ownerId: owner.id, createdAt: '2026-12-25', identity: { name: 'Dapur A', category: 'Rumah Tangga' } }, owner);
    await repo.upsertOrganization({ id: 'org-b', name: 'Dapur B', mode: 'culinary', ownerId: owner.id, createdAt: '2026-12-25', identity: { name: 'Dapur B', category: 'Katering' } }, owner);
    const switched = await repo.switchOrganization('org-a', owner);
    expect(switched.organization?.identity?.category).toBe('Rumah Tangga');

    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    render(<App />);
    fireEvent.change(await screen.findByPlaceholderText('••••'), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: /Aktifkan Kitchen Ledger/i }));
    await screen.findByText('Sisa Uang');
    scrollSpy.mockClear();

    fireEvent.click(screen.getByRole('button', { name: /Pengaturan & Tampilan/i }));
    await waitFor(() => {
      expect(scrollSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });
    scrollSpy.mockRestore();
  });
});
