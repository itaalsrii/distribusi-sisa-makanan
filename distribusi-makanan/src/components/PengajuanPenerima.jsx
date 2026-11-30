import React, { useState, useEffect } from 'react';
import { colors } from '../theme';
import './PengajuanPenerima.css';

const KEY_KLAIM = 'surplus_klaim';
const OPSI_STATUS = ['Diproses', 'Siap Diambil/Dikirim', 'Selesai'];

// nama class CSS untuk tiap status
const kelasStatus = {
  'Menunggu Konfirmasi': 'pp-warna-warning',
  Diproses: 'pp-warna-warning',
  'Siap Diambil/Dikirim': 'pp-warna-info',
  Selesai: 'pp-warna-success',
  Ditolak: 'pp-warna-primary'
};

const kelasPembayaran = {
  'Menunggu Verifikasi': 'pp-warna-warning',
  Terverifikasi: 'pp-warna-success',
  Ditolak: 'pp-warna-primary'
};

// warna dari theme.js diteruskan ke CSS sebagai variabel
const temaCss = {
  '--pp-bg': colors.bg,
  '--pp-surface': colors.surface,
  '--pp-surface-light': colors.surfaceLight,
  '--pp-text': colors.text,
  '--pp-muted': colors.muted,
  '--pp-border': colors.border,
  '--pp-primary': colors.primary,
  '--pp-warning': colors.warning,
  '--pp-success': colors.success
};

function bacaKlaim() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY_KLAIM) || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

const samaNama = (a, b) =>
  String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

// tanggal diambil dari id klaim 
function formatTanggal(id) {
  const waktu = parseInt(String(id).split('-')[0], 10);
  if (!waktu) return '-';
  const d = new Date(waktu);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

function formatHarga(klaim) {
  const total = Number(klaim.harga || 0) * Number(klaim.jumlah || 1);
  return total === 0 ? 'Gratis' : `Rp ${total.toLocaleString('id-ID')}`;
}

const metodeAmbil = (k) => k.metodePengambilan || k.metode || '-';
const metodeBayar = (k) => k.metodePembayaran || (Number(k.harga || 0) === 0 ? 'Gratis' : k.metode || '-');
const perluVerifikasi = (k) => ['QRIS', 'Virtual Account'].includes(metodeBayar(k));

export default function PengajuanPenerima({ namaMitra }) {
  const [semuaKlaim, setSemuaKlaim] = useState(bacaKlaim);
  const [buktiTerbuka, setBuktiTerbuka] = useState(null); 

  // update otomatis kalau halaman penerima menambah klaim baru
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === KEY_KLAIM) setSemuaKlaim(bacaKlaim());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // tiap Mitra hanya melihat klaim untuk restorannya sendiri
  const klaimMitra = semuaKlaim
    .filter((k) => samaNama(k.restoran, namaMitra))
    .reverse();

  // simpan perubahan satu klaim. 
  const ubahKlaim = (id, perubahan) => {
    const terbaru = bacaKlaim().map((k) => (k.id === id ? { ...k, ...perubahan } : k));
    localStorage.setItem(KEY_KLAIM, JSON.stringify(terbaru));
    window.dispatchEvent(new Event('surplus-claims-updated'));
    setSemuaKlaim(terbaru);
  };

  const ubahStatus = (id, statusBaru) => ubahKlaim(id, { status: statusBaru });

  const verifikasiPembayaran = (id) => ubahKlaim(id, { statusPembayaran: 'Terverifikasi' });

  const tolakPembayaran = (klaim) => {
    const yakin = window.confirm(
      `Tolak pembayaran dari ${klaim.nama}? Klaim akan dibatalkan dan stok porsi dikembalikan.`
    );
    if (!yakin) return;
    ubahKlaim(klaim.id, { statusPembayaran: 'Ditolak', status: 'Ditolak' });
  };

  const buktiAdalahPdf = buktiTerbuka && String(buktiTerbuka.buktiPembayaran).startsWith('data:application/pdf');

  return (
    <div style={temaCss}>
      <div className="pp-banner">
        <svg
          viewBox="0 0 24 24"
          width="68"
          height="68"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16" />
          <path d="m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" />
          <path d="m2 15 6 6" />
          <path d="M19.5 8.5c.7-.7 1.5-1.6 1.5-2.7A2.73 2.73 0 0 0 16 4a2.78 2.78 0 0 0-5 1.8c0 1.2.8 2 1.5 2.8L16 12Z" />
        </svg>
        <div>
          <h1 className="pp-judul">
            Kelola Pengajuan Penerima
          </h1>
          <p className="pp-subjudul">
            Kelola pengajuan, verifikasi pembayaran, dan status penyerahan makanan
          </p>
        </div>
      </div>

      <div className="pp-section">
        <div className="pp-table-card">
          <table className="pp-table">
            <colgroup>
              <col className="pp-col-tanggal" />
              <col className="pp-col-makanan" />
              <col className="pp-col-penerima" />
              <col className="pp-col-alamat" />
              <col className="pp-col-ambil" />
              <col className="pp-col-bayar" />
              <col className="pp-col-harga" />
              <col className="pp-col-status" />
            </colgroup>
            <thead>
              <tr>
                <th className="pp-th">Hari & Tanggal</th>
                <th className="pp-th">Makanan</th>
                <th className="pp-th">Penerima</th>
                <th className="pp-th">Alamat</th>
                <th className="pp-th">Pengambilan</th>
                <th className="pp-th">Pembayaran</th>
                <th className="pp-th">Harga</th>
                <th className="pp-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {klaimMitra.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="pp-td pp-kosong"
                  >
                    <div className="pp-kosong-judul">
                      Belum ada pengajuan
                    </div>
                    <div className="pp-kosong-teks">
                      Pengajuan dari penerima untuk {namaMitra} akan muncul di sini.
                    </div>
                  </td>
                </tr>
              )}

              {klaimMitra.map((klaim) => {
                const ditolak = klaim.status === 'Ditolak';
                const bayar = metodeBayar(klaim);
                const adaVerifikasi = perluVerifikasi(klaim);
                const statusBayar = klaim.statusPembayaran || 'Menunggu Verifikasi';
                const opsi = OPSI_STATUS.includes(klaim.status)
                  ? OPSI_STATUS
                  : [klaim.status, ...OPSI_STATUS];

                return (
                  <tr key={klaim.id}>
                    <td className="pp-td">{formatTanggal(klaim.id)}</td>

                    <td className="pp-td">
                      {klaim.makanan}
                      <div className="pp-muted">({klaim.jumlah} porsi)</div>
                    </td>

                    <td className="pp-td">
                      <div>{klaim.nama}</div>
                      <div className="pp-muted">{klaim.whatsapp}</div>
                    </td>

                    <td className="pp-td">{klaim.alamatPenerima || '-'}</td>

                    <td className="pp-td">{metodeAmbil(klaim)}</td>

                    <td className="pp-td">
                      <div>{bayar}</div>
                      {klaim.bankVA && <div className="pp-muted">Bank {klaim.bankVA}</div>}

                      {adaVerifikasi && (
                        <>
                          <span className={`pp-pill ${kelasPembayaran[statusBayar] || 'pp-warna-muted'}`}>
                            {statusBayar}
                          </span>

                          <div className="pp-aksi-bayar">
                            {klaim.buktiPembayaran && (
                              <button
                                type="button"
                                className="pp-btn pp-btn-bukti"
                                onClick={() => setBuktiTerbuka(klaim)}
                              >
                                Lihat Bukti
                              </button>
                            )}
                            {statusBayar === 'Menunggu Verifikasi' && (
                              <>
                                <button
                                  type="button"
                                  className="pp-btn pp-btn-verifikasi"
                                  onClick={() => verifikasiPembayaran(klaim.id)}
                                >
                                  Verifikasi
                                </button>
                                <button
                                  type="button"
                                  className="pp-btn pp-btn-tolak"
                                  onClick={() => tolakPembayaran(klaim)}
                                >
                                  Tolak
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </td>

                    <td className="pp-td">{formatHarga(klaim)}</td>

                    <td className="pp-td">
                      {ditolak ? (
                        <span className="pp-pill pp-pill-status pp-warna-primary">Ditolak</span>
                      ) : (
                        <select
                          className={`pp-select ${kelasStatus[klaim.status] || ''}`}
                          value={klaim.status}
                          onChange={(e) => ubahStatus(klaim.id, e.target.value)}
                        >
                          {opsi.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* popup lihat bukti pembayaran */}
      {buktiTerbuka && (
        <div
          className="pp-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBuktiTerbuka(null);
          }}
        >
          <div className="pp-modal">
            <h2 className="pp-modal-judul">Bukti Pembayaran</h2>
            <p className="pp-modal-sub">
              {buktiTerbuka.nama} · {buktiTerbuka.makanan} ({buktiTerbuka.jumlah} porsi) ·{' '}
              {formatHarga(buktiTerbuka)}
            </p>

            {buktiAdalahPdf ? (
              <iframe
                title="Bukti pembayaran"
                src={buktiTerbuka.buktiPembayaran}
                className="pp-bukti-pdf"
              />
            ) : (
              <img
                src={buktiTerbuka.buktiPembayaran}
                alt="Bukti pembayaran"
                className="pp-bukti-gambar"
              />
            )}

            {buktiTerbuka.namaFileBukti && (
              <p className="pp-muted pp-nama-file">File: {buktiTerbuka.namaFileBukti}</p>
            )}

            <div className="pp-modal-aksi">
              <button
                type="button"
                onClick={() => setBuktiTerbuka(null)}
                className="pp-btn-tutup"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}