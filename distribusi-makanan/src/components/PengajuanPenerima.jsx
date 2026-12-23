import React, { useState, useEffect, useCallback } from 'react';
import './PengajuanPenerima.css';

const API_KLAIM_MITRA = 'http://localhost:3000/api/klaim/mitra';
const API_UBAH_KLAIM = 'http://localhost:3000/api/klaim';
const OPSI_STATUS = ['Diproses', 'Siap Diambil/Dikirim', 'Selesai'];

// Urutan tahapan status. Status hanya boleh maju satu tahap demi satu tahap
// (tidak boleh langsung lompat, misalnya dari Diproses langsung ke Selesai).
// Mundur ke tahap sebelumnya tetap diperbolehkan.
const URUTAN_STATUS = ['Menunggu Konfirmasi', 'Diproses', 'Siap Diambil/Dikirim', 'Selesai'];

const bolehPindahStatus = (dari, ke) => {
  const posisiKe = URUTAN_STATUS.indexOf(ke);
  if (posisiKe === -1) return true;
  // status lama yang tidak ada di urutan dianggap berada sebelum tahap pertama
  const posisiDari = URUTAN_STATUS.indexOf(dari);
  return posisiKe <= posisiDari + 1;
};

// seberapa sering badge notifikasi mengecek klaim baru ke server (milidetik). 15000 = 15 detik
const INTERVAL_CEK_BADGE = 15000;

const kelasStatus = {
  'Menunggu Konfirmasi': 'pp-warna-warning',
  Disetujui: 'pp-warna-info',
  Diproses: 'pp-warna-warning',
  'Siap Diambil/Dikirim': 'pp-warna-info',
  Selesai: 'pp-warna-success',
  Ditolak: 'pp-warna-primary'
};

const kelasPembayaran = {
  'Menunggu Verifikasi': 'pp-warna-warning',
  Terverifikasi: 'pp-warna-success',
  Ditolak: 'pp-warna-primary',
  'Tidak Memerlukan Pembayaran Online': 'pp-warna-muted'
};

function formatTanggal(waktuKlaim) {
  if (!waktuKlaim) return '-';

  // MySQL mengirim DATETIME sebagai string, misalnya 2026-12-18 14:30:00.
  const tanggal = String(waktuKlaim).slice(0, 10);
  const cocok = tanggal.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!cocok) return '-';

  return `${cocok[3]}/${cocok[2]}/${cocok[1]}`;
}

function formatHarga(klaim) {
  const total = klaim.totalHarga != null
    ? Number(klaim.totalHarga)
    : Number(klaim.harga || 0) * Number(klaim.jumlah || 1);

  return total === 0 ? 'Gratis' : `Rp ${total.toLocaleString('id-ID')}`;
}

const metodeAmbil = (klaim) =>
  klaim.metodePengambilan || klaim.metode || '-';

const metodeBayar = (klaim) =>
  klaim.metodePembayaran ||
  (Number(klaim.harga || 0) === 0 ? 'Gratis' : klaim.metode || '-');

const perluVerifikasi = (klaim) =>
  ['QRIS', 'Virtual Account'].includes(metodeBayar(klaim));

// Klaim dihitung "perlu tindakan" selama Mitra belum selesai menanganinya:
// - status masih "Menunggu Konfirmasi", atau
// - pembayaran QRIS/Virtual Account masih "Menunggu Verifikasi".
// Klaim yang sudah Selesai atau Ditolak tidak dihitung lagi.
const perluTindakan = (klaim) => {
  if (klaim.status === 'Selesai' || klaim.status === 'Ditolak') return false;

  const statusBayar = klaim.statusPembayaran || 'Menunggu Verifikasi';
  const statusBelumDiproses = klaim.status === 'Menunggu Konfirmasi';
  const pembayaranBelumDicek =
    perluVerifikasi(klaim) && statusBayar === 'Menunggu Verifikasi';

  return statusBelumDiproses || pembayaranBelumDicek;
};

// Badge angka untuk tombol "Pengajuan Penerima" di dashboard Mitra.
// Pakai di dashboard:  import PengajuanPenerima, { BadgePengajuan } from './PengajuanPenerima';
// Di MitraNavbar dipakai dengan className="mitra-badge" supaya mengikuti gaya navbar.
export function BadgePengajuan({ namaMitra, className = 'pp-notif-badge' }) {
  const [jumlah, setJumlah] = useState(0);

  const hitung = useCallback(async () => {
    const nama = String(namaMitra || '').trim();
    if (!nama) {
      setJumlah(0);
      return;
    }

    try {
      const response = await fetch(
        `${API_KLAIM_MITRA}?nama_usaha=${encodeURIComponent(nama)}`
      );
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) return;
      setJumlah(data.filter(perluTindakan).length);
    } catch {
      // gagal sementara (server mati, dll): biarkan angka terakhir tetap tampil
    }
  }, [namaMitra]);

  useEffect(() => {
    hitung();

    // Mitra mengubah status/pembayaran -> angka langsung diperbarui.
    window.addEventListener('surplus-claims-updated', hitung);
    // Klaim baru dari Penerima masuk lewat cek berkala dan saat tab dibuka kembali.
    window.addEventListener('focus', hitung);
    const timer = setInterval(hitung, INTERVAL_CEK_BADGE);

    return () => {
      window.removeEventListener('surplus-claims-updated', hitung);
      window.removeEventListener('focus', hitung);
      clearInterval(timer);
    };
  }, [hitung]);

  if (jumlah <= 0) return null;

  return (
    <span
      className={className}
      aria-label={`${jumlah} pengajuan perlu ditindaklanjuti`}
    >
      {jumlah > 99 ? '99+' : jumlah}
    </span>
  );
}

export default function PengajuanPenerima({ namaMitra }) {
  const [semuaKlaim, setSemuaKlaim] = useState([]);
  const [buktiTerbuka, setBuktiTerbuka] = useState(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [pesanError, setPesanError] = useState('');
  const [klaimDiperbarui, setKlaimDiperbarui] = useState([]);

  // Semua data pengajuan dibaca langsung dari tabel klaim melalui backend.
  const ambilKlaim = useCallback(async () => {
    if (!namaMitra || !String(namaMitra).trim()) {
      setSemuaKlaim([]);
      setPesanError('Nama usaha Mitra tidak ditemukan. Silakan login ulang.');
      setSedangMemuat(false);
      return;
    }

    setSedangMemuat(true);
    setPesanError('');

    try {
      const url = `${API_KLAIM_MITRA}?nama_usaha=${encodeURIComponent(String(namaMitra).trim())}`;
      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Gagal mengambil data pengajuan.');
      }

      setSemuaKlaim(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil pengajuan Mitra:', error);
      setPesanError(error.message || 'Tidak dapat terhubung ke server.');
    } finally {
      setSedangMemuat(false);
    }
  }, [namaMitra]);

  useEffect(() => {
    ambilKlaim();

    // Muat ulang jika data klaim berubah dari halaman lain pada aplikasi.
    const onClaimsUpdated = () => ambilKlaim();
    const onStorage = (event) => {
      if (event.key === 'surplus_klaim') ambilKlaim();
    };

    window.addEventListener('surplus-claims-updated', onClaimsUpdated);
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('surplus-claims-updated', onClaimsUpdated);
      window.removeEventListener('storage', onStorage);
    };
  }, [ambilKlaim]);

  // Simpan perubahan status ke MySQL, termasuk status pembayaran.
  const ubahKlaim = async (id, perubahan) => {
    setKlaimDiperbarui((sebelumnya) => [...sebelumnya, id]);

    const body = { nama_usaha: namaMitra };
    if (Object.prototype.hasOwnProperty.call(perubahan, 'status')) {
      body.status = perubahan.status;
    }
    if (Object.prototype.hasOwnProperty.call(perubahan, 'statusPembayaran')) {
      body.status_pembayaran = perubahan.statusPembayaran;
    }

    try {
      const response = await fetch(`${API_UBAH_KLAIM}/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Gagal memperbarui pengajuan.');
      }

      await ambilKlaim();
      window.dispatchEvent(new Event('surplus-claims-updated'));
      return true;
    } catch (error) {
      console.error('Gagal memperbarui klaim:', error);
      window.alert(error.message || 'Tidak dapat memperbarui pengajuan.');
      return false;
    } finally {
      setKlaimDiperbarui((sebelumnya) => sebelumnya.filter((item) => item !== id));
    }
  };

  const ubahStatus = async (klaim, statusBaru) => {
    if (klaim.status === 'Selesai' || klaim.status === 'Ditolak') return;

    if (!bolehPindahStatus(klaim.status, statusBaru)) {
      window.alert('Status harus diubah bertahap, tidak bisa langsung lompat ke tahap berikutnya.');
      return;
    }

    if (statusBaru === 'Selesai') {
      if (perluVerifikasi(klaim) && klaim.statusPembayaran !== 'Terverifikasi') {
        window.alert('Verifikasi pembayaran dulu sebelum pengajuan diselesaikan.');
        return;
      }

      const yakin = window.confirm(
        `Tandai pengajuan ${klaim.nama} sebagai Selesai? Status tidak bisa diubah lagi.`
      );
      if (!yakin) return;
    }

    await ubahKlaim(klaim.id, { status: statusBaru });
  };

  const verifikasiPembayaran = async (id) => {
    await ubahKlaim(id, { statusPembayaran: 'Terverifikasi' });
  };

  const tolakPembayaran = async (klaim) => {
    if (klaim.status === 'Selesai') return;

    const yakin = window.confirm(
      `Tolak pembayaran dari ${klaim.nama}? Klaim akan dibatalkan dan stok porsi dikembalikan.`
    );
    if (!yakin) return;

    await ubahKlaim(klaim.id, {
      statusPembayaran: 'Ditolak',
      status: 'Ditolak'
    });
  };

  const buktiAdalahPdf =
    buktiTerbuka && String(buktiTerbuka.buktiPembayaran || '').startsWith('data:application/pdf');

  return (
    <div className="pp-page">
      <div className="pp-banner">
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16" />
          <path d="m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" />
          <path d="m2 15 6 6" />
          <path d="M19.5 8.5c.7-.7 1.5-1.6 1.5-2.7A2.73 2.73 0 0 0 16 4a2.78 2.78 0 0 0-5 1.8c0 1.2.8 2 1.5 2.8L16 12Z" />
        </svg>
        <div>
          <h1 className="pp-judul">Kelola Pengajuan Penerima</h1>
          <p className="pp-subjudul">Kelola pengajuan, verifikasi pembayaran, dan status penyerahan makanan</p>
        </div>
      </div>

      <div className="pp-section">
        <div className="pp-table-card">
          <table className="pp-table">
            <thead>
              <tr>
                <th className="pp-th" style={{ width: '9%' }}>Hari &amp; Tanggal</th>
                <th className="pp-th" style={{ width: '13%' }}>Makanan</th>
                <th className="pp-th" style={{ width: '13%' }}>Penerima</th>
                <th className="pp-th" style={{ width: '15%' }}>Alamat</th>
                <th className="pp-th" style={{ width: '10%' }}>Pengambilan</th>
                <th className="pp-th" style={{ width: '18%' }}>Pembayaran</th>
                <th className="pp-th" style={{ width: '9%' }}>Harga</th>
                <th className="pp-th" style={{ width: '13%' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {sedangMemuat ? (
                <tr>
                  <td colSpan={8} className="pp-td pp-kosong">Memuat data pengajuan...</td>
                </tr>
              ) : pesanError ? (
                <tr>
                  <td colSpan={8} className="pp-td pp-kosong">{pesanError}</td>
                </tr>
              ) : semuaKlaim.length === 0 ? (
                <tr>
                  <td colSpan={8} className="pp-td pp-kosong">
                    Belum ada pengajuan untuk {namaMitra}.
                  </td>
                </tr>
              ) : (
                semuaKlaim.map((klaim) => {
                  const ditolak = klaim.status === 'Ditolak';
                  const selesai = klaim.status === 'Selesai';
                  const bayar = metodeBayar(klaim);
                  const statusBayar = klaim.statusPembayaran || 'Menunggu Verifikasi';
                  const opsi = OPSI_STATUS.includes(klaim.status)
                    ? OPSI_STATUS
                    : [klaim.status, ...OPSI_STATUS];
                  const sedangUpdate = klaimDiperbarui.includes(klaim.id);

                  return (
                    <tr key={klaim.id} className={selesai ? 'pp-row-selesai' : ''}>
                      <td className="pp-td">{formatTanggal(klaim.waktuKlaim)}</td>
                      <td className="pp-td">
                        {klaim.makanan || '-'}
                        <div className="pp-muted">({klaim.jumlah} porsi)</div>
                      </td>
                      <td className="pp-td">
                        <strong>{klaim.nama || '-'}</strong>
                        <div className="pp-muted">{klaim.whatsapp || '-'}</div>
                      </td>
                      <td className="pp-td">{klaim.alamatPenerima || '-'}</td>
                      <td className="pp-td">{metodeAmbil(klaim)}</td>
                      <td className="pp-td">
                        <div>{bayar}</div>
                        {klaim.bankVA && <div className="pp-muted">Bank {klaim.bankVA}</div>}

                        {perluVerifikasi(klaim) && (
                          <>
                            <span className={`pp-pill ${kelasPembayaran[statusBayar] || 'pp-warna-muted'}`}>
                              {statusBayar}
                            </span>
                            <div className="pp-aksi-bayar">
                              {klaim.buktiPembayaran && (
                                <button type="button" className="pp-btn pp-btn-bukti" onClick={() => setBuktiTerbuka(klaim)}>
                                  Lihat Bukti
                                </button>
                              )}
                              {statusBayar === 'Menunggu Verifikasi' && !ditolak && (
                                <>
                                  <button type="button" className="pp-btn pp-btn-verifikasi" disabled={sedangUpdate} onClick={() => verifikasiPembayaran(klaim.id)}>
                                    Verifikasi
                                  </button>
                                  {!selesai && (
                                    <button type="button" className="pp-btn pp-btn-tolak" disabled={sedangUpdate} onClick={() => tolakPembayaran(klaim)}>
                                      Tolak
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="pp-td">{formatHarga(klaim)}</td>
                      <td className="pp-td">
                        {selesai ? (
                          <span className="pp-pill pp-pill-status pp-warna-success">✓ Selesai</span>
                        ) : ditolak ? (
                          <span className="pp-pill pp-pill-status pp-warna-primary">Ditolak</span>
                        ) : (
                          <select
                            className={`pp-select ${kelasStatus[klaim.status] || ''}`}
                            value={klaim.status}
                            disabled={sedangUpdate}
                            onChange={(e) => ubahStatus(klaim, e.target.value)}
                          >
                            {opsi.map((status) => (
                              <option key={status} value={status} disabled={!bolehPindahStatus(klaim.status, status)}>{status}</option>
                            ))}
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {buktiTerbuka && (
        <div className="pp-overlay" onClick={(e) => { if (e.target === e.currentTarget) setBuktiTerbuka(null); }}>
          <div className="pp-modal">
            <h2 className="pp-modal-judul">Bukti Pembayaran</h2>
            <p className="pp-modal-sub">
              {buktiTerbuka.nama} · {buktiTerbuka.makanan} ({buktiTerbuka.jumlah} porsi) · {formatHarga(buktiTerbuka)}
            </p>
            {buktiAdalahPdf ? (
              <iframe title="Bukti pembayaran" src={buktiTerbuka.buktiPembayaran} className="pp-bukti-pdf" />
            ) : (
              <img src={buktiTerbuka.buktiPembayaran} alt="Bukti pembayaran" className="pp-bukti-gambar" />
            )}
            {buktiTerbuka.namaFileBukti && <p className="pp-muted">File: {buktiTerbuka.namaFileBukti}</p>}
            <div className="pp-modal-aksi">
              <button type="button" className="pp-btn-tutup" onClick={() => setBuktiTerbuka(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}