import React, { useState, useEffect } from 'react';
import './LaporanMitra.css';

const KEY_KLAIM = 'surplus_klaim';
const KOLOM = ['Nama Penerima', 'Tanggal/Waktu', 'Nama Makanan', 'Jumlah', 'Nominal', 'Alamat'];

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

const dua = (n) => String(n).padStart(2, '0');

const formatTanggal = (d) => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;

function formatWaktu(k) {
  const w = waktuKlaim(k);
  if (!w) return '-';
  const d = new Date(w);
  return `${formatTanggal(d)} ${dua(d.getHours())}:${dua(d.getMinutes())}`;
}

const nominalKlaim = (k) => Number(k.harga || 0) * Number(k.jumlah || 1);

const rupiah = (total) => (total === 0 ? 'Rp 0 (Gratis)' : `Rp ${total.toLocaleString('id-ID')}`);

const alamatKlaim = (k) => k.alamatPenerima || '-';

const esc = (teks) =>
  String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function IkonFile({ children }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6" />
      {children}
    </svg>
  );
}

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

  const namaFile = (ekstensi) =>
    `rekap-penyaluran-${String(namaMitra).trim().toLowerCase().replace(/\s+/g, '-')}-${formatTanggal(new Date())}.${ekstensi}`;

  // isi tabel dipakai bareng untuk Excel dan PDF
  const buatTabel = () => {
    const isi = baris
      .map(
        (k) => `<tr>
          <td>${esc(k.nama)}</td>
          <td>${esc(formatWaktu(k))}</td>
          <td>${esc(k.makanan)}</td>
          <td>${esc(k.jumlah)}</td>
          <td>${esc(rupiah(nominalKlaim(k)))}</td>
          <td>${esc(alamatKlaim(k))}</td>
        </tr>`
      )
      .join('');

    return `<table border="1">
      <thead><tr>${KOLOM.map((j) => `<th>${j}</th>`).join('')}</tr></thead>
      <tbody>${isi}</tbody>
      <tfoot><tr>
        <th colspan="3">Total</th><th>${totalPorsi}</th><th>${esc(rupiah(totalNominal))}</th><th></th>
      </tr></tfoot>
    </table>`;
  };

  const unduhExcel = () => {
    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="utf-8"></head>
      <body>
        <h3>Rekapitulasi Penyaluran Makanan - ${esc(namaMitra)}</h3>
        ${buatTabel()}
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
    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${esc(namaFile('pdf').replace('.pdf', ''))}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #111; padding: 24px; }
            h1 { margin: 0 0 4px; font-size: 20px; }
            p { margin: 0 0 18px; color: #555; font-size: 13px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th, td { border: 1px solid #bbb; padding: 8px 10px; text-align: left; }
            th { background: #eee; }
          </style>
        </head>
        <body>
          <h1>Rekapitulasi Penyaluran Makanan</h1>
          <p>${esc(namaMitra)} &middot; dicetak ${formatTanggal(new Date())}</p>
          ${buatTabel()}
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

  return (
    <div className="lk-page">
      <div className="lk-banner">
        <div className="lk-banner-ikon">
          <IkonFile><path d="M8 15h8m-3-3 3 3-3 3" /></IkonFile>
        </div>
        <div>
          <h1 className="lk-judul">Laporan &amp; Ekspor Rekapitulasi</h1>
          <p className="lk-subjudul">Lihat dan unduh rekapitulasi penyaluran makanan</p>
        </div>
        <div className="lk-banner-aksi">
          <button type="button" className="lk-btn lk-btn-excel" onClick={unduhExcel} disabled={baris.length === 0}>
            <IkonFile><path d="m9 12.5 6 6m0-6-6 6" /></IkonFile>
            Unduh Excel
          </button>
          <button type="button" className="lk-btn lk-btn-pdf" onClick={unduhPdf} disabled={baris.length === 0}>
            <IkonFile>
              <text x="12" y="17.5" textAnchor="middle" fontSize="6.5" fontWeight="800"
                fill="currentColor" stroke="none">PDF</text>
            </IkonFile>
            Unduh PDF
          </button>
        </div>
      </div>

      <div className="lk-table-card">
        <table className="lk-table">
          <thead>
            <tr>
              {KOLOM.map((judul) => <th key={judul}>{judul}</th>)}
            </tr>
          </thead>
          <tbody>
            {baris.length === 0 && (
              <tr>
                <td colSpan={6} className="lk-kosong">
                  Belum ada penyaluran yang selesai untuk {namaMitra}.
                </td>
              </tr>
            )}
            {baris.map((k) => (
              <tr key={k.id}>
                <td><strong>{k.nama}</strong></td>
                <td>{formatWaktu(k)}</td>
                <td>{k.makanan}</td>
                <td>{k.jumlah}</td>
                <td>
                  {nominalKlaim(k) === 0 ? <span className="lk-gratis">Gratis</span> : rupiah(nominalKlaim(k))}
                </td>
                <td>{alamatKlaim(k)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}