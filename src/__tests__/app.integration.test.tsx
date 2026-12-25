import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';

describe('Kitchen Ledger End-to-End UI Flow', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('onboards Owner, loads sample data, opens Command Palette, scales recipe, switches theme, and checks DB integrity', async () => {
    render(<App />);

    // 1. Initial Owner setup
    const pinInput = await screen.findByPlaceholderText('••••');
    fireEvent.change(pinInput, { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: /Aktifkan Kitchen Ledger/i }));

    // 2. Dashboard appears with Kitchen Pulse and empty-state onboarding CTA
    await waitFor(() => {
      expect(screen.getByText(/LABA BERSIH AKURAT/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Muat Data Contoh Dapur/i }));

    await waitFor(() => {
      expect(screen.getByText(/Fillet Dada Ayam/i)).toBeInTheDocument();
    });

    // 3. Open Command Palette and jump to Recipes -> Digital Recipe Book -> 2x scaler
    fireEvent.click(screen.getByRole('button', { name: /Buka Command Palette/i }));
    const cmdInput = await screen.findByPlaceholderText(/Cari halaman, bahan, resep/i);
    fireEvent.change(cmdInput, { target: { value: 'Buku Resep' } });
    fireEvent.click(screen.getByText(/Buka Resep & Buku Resep Digital/i));

    const bookBtn = await screen.findByRole('button', { name: /Buku Resep/i });
    fireEvent.click(bookBtn);
    await waitFor(() => {
      expect(screen.getAllByText(/Nasi Ayam Panggang Rempah/i).length).toBeGreaterThanOrEqual(2);
    });
    fireEvent.click(screen.getByRole('button', { name: '2x' }));
    expect(screen.getByText(/Porsi: 40/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tutup Buku Resep/i }));

    // 4. Open Command Palette and navigate to Appearance & Backup
    fireEvent.click(screen.getByRole('button', { name: /Buka Command Palette/i }));
    const cmdInput2 = await screen.findByPlaceholderText(/Cari halaman, bahan, resep/i);
    fireEvent.change(cmdInput2, { target: { value: 'Appearance' } });
    fireEvent.click(screen.getByText(/Buka Appearance Studio & Backup/i));

    const themeSelect = await screen.findByLabelText(/Tema/i);
    fireEvent.change(themeSelect, { target: { value: 'oled' } });

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('oled');
    });

    // 5. Verify mobile floating Liquid Glass dock routes & dedicated Menu page
    const mobileDock = screen.getByRole('navigation', { name: /Navigasi cepat mobile/i });
    expect(mobileDock).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Buka menu navigasi/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Menu lainnya/i }));
    expect(screen.getByRole('button', { name: /Menu lainnya/i })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByText(/Organisasi & Sistem/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pengaturan & Appearance Studio/i }));
    expect(await screen.findByRole('button', { name: /Kembali ke Menu/i })).toBeInTheDocument();

    // 6. Run Database Integrity Check on loaded sample data
    fireEvent.click(screen.getByRole('button', { name: /Cek Integritas DB/i }));
    await waitFor(() => {
      expect(screen.getByText(/Valid \(4 transaksi/i)).toBeInTheDocument();
    });

    // 7. Switch Universal Operation Mode to Household & navigate About, Support, Feedback, Privacy, Terms
    const modeSelect = screen.getByLabelText(/Mode Operasional/i);
    fireEvent.change(modeSelect, { target: { value: 'household' } });
    await waitFor(() => {
      expect((modeSelect as HTMLSelectElement).value).toBe('household');
    });

    fireEvent.click(screen.getAllByRole('button', { name: /Tentang Aplikasi/i })[0]);
    expect(await screen.findByRole('heading', { name: /Tentang Aplikasi/i, level: 1 })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Dukung Developer/i })[0]);
    expect(await screen.findByRole('link', { name: 'DEMONZDEV Support' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Kirim Masukan/i })[0]);
    expect(await screen.findByRole('heading', { name: /Kirim Masukan & Laporan/i })).toBeInTheDocument();

    // Validate Feedback form submission
    fireEvent.change(screen.getByLabelText(/Judul Masukan/i), { target: { value: 'Mode Keluarga Mantap' } });
    fireEvent.change(screen.getByLabelText(/Detail Masukan/i), { target: { value: 'Sangat membantu pencatatan belanja harian.' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan Masukan/i }));
    expect(await screen.findByText(/Mode Keluarga Mantap/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Kebijakan Privasi/i })[0]);
    expect(await screen.findByRole('heading', { name: /Privasi & Kendali Penuh Data Lokal/i })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Syarat & Ketentuan/i })[0]);
    expect(await screen.findByRole('heading', { name: /Ketentuan Penggunaan Kitchen Ledger/i })).toBeInTheDocument();
  });
});
