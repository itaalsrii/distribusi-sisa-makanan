import React, { useState, useEffect } from 'react';
import { colors } from '../theme';
import './LaporanMitra.css';

const KEY_KLAIM = 'surplus_klaim';

// warna dari theme.js diteruskan ke CSS sebagai variabel
const temaCss = {
  '--lk-bg': colors.bg,
  '--lk-surface': colors.surface,
  '--lk-text': colors.text,
  '--lk-muted': colors.muted,
  '--lk-primary': colors.primary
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

function waktuKlaim(k) {
  const w = parseInt(String(k.id).split('-')[0], 10);
  if (w) return w;
  const t = Date.parse(k.waktuKlaim);
  return Number.isNaN(t) ? 0 : t;
}

function formatWaktu(k) {
  const w = waktuKlaim(k);
  if (!w) return '-';
  const d = new Date(w);
  const dua = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())} ${dua(d.getHours())}:${dua(d.getMinutes())}`;
}

const nominalKlaim = (k) => Number(k.harga || 0) * Number(k.jumlah || 1);

const formatNominal = (k) => {
  const total = nominalKlaim(k);
  return total === 0 ? 'Rp 0 (Gratis)' : `Rp ${total.toLocaleString('id-ID')}`;
};

const alamatKlaim = (k) => k.alamatPenerima || '-';

const esc = (teks) =>
  String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default function LaporanMitra({ namaMitra }) {
  const [semuaKlaim, setSemuaKlaim] = useState(bacaKlaim);

  // update otomatis kalau klaim berubah
  useEffect(() => {
    const muat = () => setSemuaKlaim(bacaKlaim());
    window.addEventListener('storage', muat);
    window.addEventListener('surplus-claims-updated', muat);
    return () => {
      window.removeEventListener('storage', muat);
      window.removeEventListener('surplus-claims-updated', muat);
    };
  }, []);

  // rekapitulasi penyaluran 
  const baris = semuaKlaim
    .filter((k) => samaNama(k.restoran, namaMitra) && k.status === 'Selesai')
    .sort((a, b) => waktuKlaim(b) - waktuKlaim(a));

  const totalPorsi = baris.reduce((t, k) => t + Number(k.jumlah || 0), 0);
  const totalNominal = baris.reduce((t, k) => t + nominalKlaim(k), 0);
  const teksTotalNominal = totalNominal === 0 ? 'Rp 0 (Gratis)' : `Rp ${totalNominal.toLocaleString('id-ID')}`;

  const tanggalCetak = () => {
    const d = new Date();
    const dua = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
  };

  const namaFile = (ekstensi) =>
    `rekap-penyaluran-${String(namaMitra).trim().toLowerCase().replace(/\s+/g, '-')}-${tanggalCetak()}.${ekstensi}`;

  const unduhExcel = () => {
    const isiBaris = baris
      .map(
        (k) => `<tr>
          <td>${esc(k.nama)}</td>
          <td>${esc(formatWaktu(k))}</td>
          <td>${esc(k.makanan)}</td>
          <td>${esc(k.jumlah)}</td>
          <td>${esc(formatNominal(k))}</td>
          <td>${esc(alamatKlaim(k))}</td>
        </tr>`
      )
      .join('');

    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8"></head>
      <body>
        <table border="1">
          <tr><th colspan="6">Rekapitulasi Penyaluran Makanan - ${esc(namaMitra)}</th></tr>
          <tr>
            <th>Nama Penerima</th><th>Tanggal/Waktu</th><th>Nama Makanan</th>
            <th>Jumlah</th><th>Nominal</th><th>Alamat</th>
          </tr>
          ${isiBaris}
          <tr><th colspan="3">Total</th><th>${totalPorsi}</th><th>${esc(teksTotalNominal)}</th><th></th></tr>
        </table>
      </body>
    </html>`;

    const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = namaFile('xls');
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const unduhPdf = () => {
    const isiBaris = baris
      .map(
        (k) => `<tr>
          <td>${esc(k.nama)}</td>
          <td>${esc(formatWaktu(k))}</td>
          <td>${esc(k.makanan)}</td>
          <td class="tengah">${esc(k.jumlah)}</td>
          <td>${esc(formatNominal(k))}</td>
          <td>${esc(alamatKlaim(k))}</td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${esc(namaFile('pdf').replace('.pdf', ''))}</title>
          <style>
            body { font-family: Arial, Helvetica, sans-serif; color: #111; padding: 24px; }
            h1 { margin: 0 0 4px; font-size: 20px; }
            p { margin: 0 0 18px; color: #555; font-size: 13px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th, td { border: 1px solid #bbb; padding: 8px 10px; text-align: left; }
            th { background: #eee; }
            .tengah { text-align: center; }
            tfoot td { font-weight: bold; background: #f6f6f6; }
          </style>
        </head>
        <body>
          <h1>Rekapitulasi Penyaluran Makanan</h1>
          <p>${esc(namaMitra)} &middot; dicetak ${esc(tanggalCetak())}</p>
          <table>
            <thead>
              <tr>
                <th>Nama Penerima</th><th>Tanggal/Waktu</th><th>Nama Makanan</th>
                <th>Jumlah</th><th>Nominal</th><th>Alamat</th>
              </tr>
            </thead>
            <tbody>${isiBaris}</tbody>
            <tfoot>
              <tr>
                <td colspan="3">Total</td>
                <td class="tengah">${totalPorsi}</td>
                <td>${esc(teksTotalNominal)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </body>
      </html>`;

    const iframe = document.createElement('iframe');
    iframe.className = 'lk-iframe-cetak';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => iframe.remove(), 500);
    }, 300);
  };

  const kolom = [
    { judul: 'Nama Penerima', kelas: 'lk-col-nama' },
    { judul: 'Tanggal/Waktu', kelas: 'lk-col-waktu' },
    { judul: 'Nama Makanan', kelas: 'lk-col-makanan' },
    { judul: 'Jumlah', kelas: 'lk-col-jumlah', tengah: true },
    { judul: 'Nominal', kelas: 'lk-col-nominal', tengah: true },
    { judul: 'Alamat', kelas: 'lk-col-alamat' }
  ];

  return (
    <div style={temaCss}>
      {/* banner atas */}
      <div className="lk-banner">
        <svg viewBox="0 0 48 48" width="60" height="60" fill="none" aria-hidden="true">
          <path
            d="M10 4h19l11 11v29a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
            fill={colors.primary}
          />
          <path d="M29 4v9a2 2 0 0 0 2 2h9" fill="#a82b27" />
          <path
            d="M14 31h16m0 0-6-6m6 6-6 6"
            stroke="#16171a"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div>
          <h1 className="lk-judul">Laporan &amp; Ekspor Rekapitulasi</h1>
          <p className="lk-subjudul">
            Lihat dan unduh rekapitulasi penyaluran makanan
          </p>
        </div>

        <div className="lk-banner-aksi">
          <button
            type="button"
            onClick={unduhExcel}
            disabled={baris.length === 0}
            className="lk-btn lk-btn-excel"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
              <path d="M14 2v6h6" />
              <path d="m9 12.5 5 5m0-5-5 5" />
            </svg>
            Unduh Excel
          </button>

          <button
            type="button"
            onClick={unduhPdf}
            disabled={baris.length === 0}
            className="lk-btn lk-btn-pdf"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
              <path d="M14 2v6h6" />
              <path d="M8 17v-4h1.5a1.2 1.2 0 0 1 0 2.4H8M13 17v-4h1a2 2 0 0 1 0 4h-1" />
            </svg>
            Unduh PDF
          </button>
        </div>
      </div>

      {/* tabel rekapitulasi */}
      <div className="lk-section">
        <div className="lk-table-card">
          <table className="lk-table">
            <colgroup>
              {kolom.map((c) => (
                <col key={c.judul} className={c.kelas} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {kolom.map((c) => (
                  <th key={c.judul} className={c.tengah ? 'lk-th lk-tengah' : 'lk-th'}>
                    {c.judul}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {baris.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="lk-td lk-kosong"
                  >
                    <div className="lk-kosong-judul">
                      Belum ada penyaluran yang selesai
                    </div>
                    <div className="lk-kosong-teks">
                      Pengajuan berstatus Selesai untuk {namaMitra} akan muncul di sini.
                    </div>
                  </td>
                </tr>
              )}

              {baris.map((k) => (
                <tr key={k.id}>
                  <td className="lk-td">{k.nama}</td>
                  <td className="lk-td">{formatWaktu(k)}</td>
                  <td className="lk-td">{k.makanan}</td>
                  <td className="lk-td lk-tengah">{k.jumlah}</td>
                  <td className="lk-td lk-tengah">{formatNominal(k)}</td>
                  <td className="lk-td">{alamatKlaim(k)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}