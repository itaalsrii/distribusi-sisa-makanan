import React, { useState, useEffect } from 'react';
import { colors } from '../theme';
import './KatalogMakanan.css';

const KEY_MAKANAN = 'surplus_makanan';
const KEY_KLAIM = 'surplus_klaim';
const KEY_PEMBAYARAN = 'surplus_pembayaran';
const MAKS_FOTO = 2 * 1024 * 1024; // 2MB
const OPSI_KATEGORI = ['Makanan Berat', 'Makanan Ringan', 'Roti & Kue', 'Minuman', 'Lainnya'];
const OPSI_JENIS = ['Gratis (100% Free)', 'Berbayar (Harga Murah)'];
const BANKS = ['BCA', 'BNI', 'BRI', 'Mandiri'];

function bacaList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// data pembayaran disimpan sebagai object: { "nama mitra": { virtualAccount, qris } }
function bacaObjek(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

const samaNama = (a, b) =>
  String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

const kunciMitra = (nama) => String(nama || '').trim().toLowerCase();

// porsi yang sudah diklaim 
const hitungTerklaim = (klaim, idMakanan) =>
  klaim
    .filter((k) => k.idMakanan === idMakanan && k.status !== 'Ditolak')
    .reduce((total, k) => total + Number(k.jumlah || 0), 0);

const formAwal = {
  makanan: '',
  kategori: OPSI_KATEGORI[0],
  jenis: OPSI_JENIS[0],
  porsi: '',
  harga: '',
  jam: '',
  alamat: '',
  deskripsi: ''
};

const vaAwal = { BCA: '', BNI: '', BRI: '', Mandiri: '' };

// warna dari theme.js diteruskan ke CSS sebagai variabel
const temaCss = {
  '--km-bg': colors.bg,
  '--km-surface': colors.surface,
  '--km-surface-light': colors.surfaceLight,
  '--km-text': colors.text,
  '--km-muted': colors.muted,
  '--km-border': colors.border,
  '--km-primary': colors.primary,
  '--km-warning': colors.warning,
  '--km-success': colors.success
};

export default function KatalogMakanan({ namaMitra }) {
  const [semuaMakanan, setSemuaMakanan] = useState(() => bacaList(KEY_MAKANAN));
  const [semuaKlaim, setSemuaKlaim] = useState(() => bacaList(KEY_KLAIM));
  const [modal, setModal] = useState(null); // null | 'form' | 'hapus' | 'bayar'
  const [editId, setEditId] = useState(null); // null = tambah baru, angka = edit
  const [itemHapus, setItemHapus] = useState(null);
  const [form, setForm] = useState(formAwal);
  const [gambar, setGambar] = useState(null);
  const [inputKey, setInputKey] = useState(0); // reset input file
  const [error, setError] = useState('');

  // state pengaturan pembayaran
  const [vaForm, setVaForm] = useState(vaAwal);
  const [qris, setQris] = useState(null);
  const [qrisInputKey, setQrisInputKey] = useState(0);
  const [errorBayar, setErrorBayar] = useState('');

  // klaim baru dari halaman penerima ikut mengubah sisa stok
  useEffect(() => {
    const muat = () => {
      setSemuaKlaim(bacaList(KEY_KLAIM));
      setSemuaMakanan(bacaList(KEY_MAKANAN));
    };
    window.addEventListener('storage', muat);
    window.addEventListener('surplus-claims-updated', muat);
    return () => {
      window.removeEventListener('storage', muat);
      window.removeEventListener('surplus-claims-updated', muat);
    };
  }, []);

  // tiap Mitra hanya lihat makanan miliknya
  const makananMitra = semuaMakanan
    .filter((m) => samaNama(m.restoran, namaMitra))
    .reverse();

  const berbayar = form.jenis === OPSI_JENIS[1];

  const simpanKeStorage = (data) => {
    localStorage.setItem(KEY_MAKANAN, JSON.stringify(data));
    window.dispatchEvent(new Event('surplus-makanan-updated'));
    setSemuaMakanan(data);
  };

  const bukaTambah = () => {
    setForm(formAwal);
    setGambar(null);
    setEditId(null);
    setError('');
    setInputKey((k) => k + 1);
    setModal('form');
  };

  const bukaEdit = (m) => {
    setForm({
      makanan: m.makanan,
      kategori: m.kategori || OPSI_KATEGORI[0],
      jenis: m.harga > 0 ? OPSI_JENIS[1] : OPSI_JENIS[0],
      porsi: String(m.porsi),
      harga: m.harga > 0 ? String(m.harga) : '',
      jam: m.jam || '',
      alamat: m.alamat || '',
      deskripsi: m.deskripsi || ''
    });
    setGambar(m.gambar || null);
    setEditId(m.id);
    setError('');
    setInputKey((k) => k + 1);
    setModal('form');
  };

  const bukaBayar = () => {
    const tersimpan = bacaObjek(KEY_PEMBAYARAN)[kunciMitra(namaMitra)] || {};
    setVaForm({ ...vaAwal, ...(tersimpan.virtualAccount || {}) });
    setQris(tersimpan.qris || null);
    setErrorBayar('');
    setQrisInputKey((k) => k + 1);
    setModal('bayar');
  };

  const tutupModal = () => {
    setModal(null);
    setItemHapus(null);
    setError('');
    setErrorBayar('');
  };

  const ubahField = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError('');
  };

  const pilihFoto = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('File harus berupa gambar (JPG, PNG, dll).');
      setInputKey((k) => k + 1);
      return;
    }
    if (file.size > MAKS_FOTO) {
      setError('Ukuran foto maksimal 2MB.');
      setInputKey((k) => k + 1);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setGambar(reader.result);
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const ubahVA = (bank, nilai) => {
    setVaForm({ ...vaForm, [bank]: nilai });
    setErrorBayar('');
  };

  const pilihQris = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorBayar('File QRIS harus berupa gambar (JPG, PNG, dll).');
      setQrisInputKey((k) => k + 1);
      return;
    }
    if (file.size > MAKS_FOTO) {
      setErrorBayar('Ukuran gambar QRIS maksimal 2MB.');
      setQrisInputKey((k) => k + 1);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setQris(reader.result);
      setErrorBayar('');
    };
    reader.readAsDataURL(file);
  };

  const simpanBayar = (e) => {
    e.preventDefault();

    // nomor VA boleh kosong
    const bersih = {};
    for (const bank of BANKS) {
      const nilai = String(vaForm[bank] || '').replace(/\s/g, '');
      if (nilai && !/^[0-9]{8,20}$/.test(nilai)) {
        setErrorBayar(`Nomor VA ${bank} harus berupa angka 8 sampai 20 digit.`);
        return;
      }
      bersih[bank] = nilai;
    }

    try {
      const semua = bacaObjek(KEY_PEMBAYARAN);
      semua[kunciMitra(namaMitra)] = { virtualAccount: bersih, qris: qris };
      localStorage.setItem(KEY_PEMBAYARAN, JSON.stringify(semua));
      window.dispatchEvent(new Event('surplus-pembayaran-updated'));
      tutupModal();
    } catch {
      setErrorBayar('Gagal menyimpan, penyimpanan browser penuh. Coba pakai gambar QRIS yang lebih kecil.');
    }
  };

  const simpan = (e) => {
    e.preventDefault();

    if (!form.makanan.trim() || !form.alamat.trim() || !form.jam) {
      setError('Nama makanan, batas jam ambil, dan lokasi wajib diisi.');
      return;
    }
    if (!(Number(form.porsi) > 0)) {
      setError('Jumlah porsi harus lebih dari 0.');
      return;
    }
    if (berbayar && !(Number(form.harga) > 0)) {
      setError('Isi harga per porsi untuk makanan berbayar.');
      return;
    }

    if (editId !== null) {
      const terklaim = hitungTerklaim(bacaList(KEY_KLAIM), editId);
      if (Number(form.porsi) < terklaim) {
        setError(`Total porsi tidak boleh kurang dari ${terklaim}, karena sudah diklaim penerima.`);
        return;
      }
    }

    const data = {
      restoran: namaMitra,
      makanan: form.makanan.trim(),
      kategori: form.kategori,
      porsi: Number(form.porsi),
      jam: form.jam,
      batas: `Hari ini, ${form.jam} WIB`,
      alamat: form.alamat.trim(),
      deskripsi: form.deskripsi.trim(),
      harga: berbayar ? Number(form.harga) : 0,
      gambar: gambar
    };

    try {

      const terbaru = bacaList(KEY_MAKANAN);
      if (editId !== null) {
        simpanKeStorage(terbaru.map((m) => (m.id === editId ? { ...m, ...data } : m)));
      } else {
        simpanKeStorage([...terbaru, { id: Date.now(), ...data }]);
      }
      tutupModal();
    } catch {
      setError('Gagal menyimpan, penyimpanan browser penuh. Coba pakai foto yang lebih kecil.');
    }
  };

  const konfirmasiHapus = () => {
    simpanKeStorage(bacaList(KEY_MAKANAN).filter((m) => m.id !== itemHapus.id));
    tutupModal();
  };


  const terklaimSaatEdit = editId !== null ? hitungTerklaim(semuaKlaim, editId) : 0;

  const iconTombolTambah = (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );

  const iconTombolBayar = (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </svg>
  );

  return (
    <div style={temaCss}>
      {/* banner atas */}
      <div className="km-banner">
        <svg viewBox="0 0 24 24" width="64" height="64" fill="none" stroke={colors.primary}
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </svg>
        <div>
          <h1 className="km-judul">Katalog Makanan Saya</h1>
          <p className="km-subjudul">
            Kelola stok, harga, foto, atau dokumen makanan yang dipublikasikan
          </p>
        </div>
        <div className="km-banner-aksi">
          <button
            type="button"
            onClick={bukaBayar}
            className="km-btn km-btn-header km-btn-bayar"
          >
            {iconTombolBayar}
            Pengaturan Pembayaran
          </button>
          <button
            type="button"
            onClick={bukaTambah}
            className="km-btn km-btn-header km-btn-tambah"
          >
            {iconTombolTambah}
            Tambah Makanan
          </button>
        </div>
      </div>

      {/* daftar kartu makanan */}
      <div className="km-section">
        {makananMitra.length === 0 ? (
          <div className="km-card km-kosong">
            <div className="km-kosong-judul">Belum ada makanan</div>
            <div className="km-kosong-teks">
              Klik "Tambah Makanan" untuk mulai membagikan makanan dari {namaMitra}.
            </div>
          </div>
        ) : (
          <div className="km-grid">
            {makananMitra.map((m) => {
              const terklaim = hitungTerklaim(semuaKlaim, m.id);
              const sisa = Math.max(0, Number(m.porsi || 0) - terklaim);
              const habis = sisa === 0;

              return (
                <div key={m.id} className="km-card">
                  {m.gambar ? (
                    <img
                      src={m.gambar}
                      alt={m.makanan}
                      className={habis ? 'km-foto km-foto-habis' : 'km-foto'}
                    />
                  ) : (
                    <div className="km-foto km-foto-kosong">Belum ada foto</div>
                  )}

                  <div className="km-info-atas">
                    {m.harga > 0 ? (
                      <span className="km-badge km-badge-warning">
                        Rp {m.harga.toLocaleString('id-ID')}
                      </span>
                    ) : (
                      <span className="km-badge km-badge-success">Gratis</span>
                    )}
                    {habis ? (
                      <span className="km-badge km-badge-primary">Habis</span>
                    ) : (
                      <span className="km-stok">Stok: {sisa} Porsi</span>
                    )}
                  </div>

                  <div className="km-nama">
                    {m.makanan}
                  </div>
                  <div className="km-batas">Batas Pengambilan: {m.batas}</div>
                  <div className="km-terklaim">
                    {terklaim} dari {m.porsi} porsi sudah diklaim
                  </div>

                  <div className="km-card-aksi">
                    <button type="button" className="km-btn km-btn-edit" onClick={() => bukaEdit(m)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="km-btn km-btn-outline"
                      onClick={() => {
                        setItemHapus(m);
                        setModal('hapus');
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* popup tambah / edit */}
      {modal === 'form' && (
        <div className="km-overlay">
          <form className="km-modal km-modal-form" onSubmit={simpan}>
            <h2 className="km-modal-judul">
              {editId !== null ? 'Edit Katalog Makanan' : 'Tambah Katalog Makanan'}
            </h2>
            <p className="km-modal-sub">
              {editId !== null
                ? 'Isi detail makanan yang ingin Anda edit'
                : 'Isi detail makanan yang ingin Anda bagikan'}
            </p>

            <div className="km-form-grid">
              <div className="km-penuh">
                <label className="km-label">Nama Makanan/Paket</label>
                <input
                  className="km-input"
                  name="makanan"
                  value={form.makanan}
                  onChange={ubahField}
                  placeholder="Contoh: Nasi Box Ayam Bakar 5 Porsi"
                />
              </div>

              <div>
                <label className="km-label">Kategori</label>
                <select className="km-input" name="kategori" value={form.kategori} onChange={ubahField}>
                  {OPSI_KATEGORI.map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="km-label">Jenis Penawaran</label>
                <select className="km-input" name="jenis" value={form.jenis} onChange={ubahField}>
                  {OPSI_JENIS.map((j) => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="km-label">Total Porsi</label>
                <input
                  className="km-input"
                  type="number"
                  min="1"
                  name="porsi"
                  value={form.porsi}
                  onChange={ubahField}
                  placeholder="Contoh: 5"
                />
                {editId !== null && (
                  <div className="km-hint">
                    Sudah diklaim penerima: {terklaimSaatEdit} porsi
                  </div>
                )}
              </div>

              <div>
                <label className="km-label">Batas Jam Ambil</label>
                <input className="km-input" type="time" name="jam" value={form.jam} onChange={ubahField} />
              </div>

              {berbayar && (
                <div className="km-penuh">
                  <label className="km-label">Harga per porsi (Rp)</label>
                  <input
                    className="km-input"
                    type="number"
                    min="1"
                    name="harga"
                    value={form.harga}
                    onChange={ubahField}
                    placeholder="Contoh: 10000"
                  />
                </div>
              )}

              <div>
                <label className="km-label">Lokasi Pengambilan</label>
                <input
                  className="km-input"
                  name="alamat"
                  value={form.alamat}
                  onChange={ubahField}
                  placeholder="Contoh: Jl. Sudirman No.24 Batam"
                />
              </div>

              <div>
                <label className="km-label">Deskripsi Singkat</label>
                <input
                  className="km-input"
                  name="deskripsi"
                  value={form.deskripsi}
                  onChange={ubahField}
                  placeholder="Contoh: Kondisi masih sangat bagus"
                />
              </div>

              <div className="km-penuh">
                <label className="km-label">Upload File Foto (maks 2MB)</label>
                <input key={inputKey} className="km-input" type="file" accept="image/*" onChange={pilihFoto} />
                {gambar && (
                  <img
                    src={gambar}
                    alt="Preview"
                    className="km-foto km-foto-preview"
                  />
                )}
              </div>
            </div>

            {error && (
              <p className="km-error">{error}</p>
            )}

            <div className="km-modal-aksi">
              <button type="button" onClick={tutupModal} className="km-btn-batal">
                Batal
              </button>
              <button type="submit" className="km-btn km-btn-simpan">
                {editId !== null ? 'Simpan Perubahan' : 'Tambah Makanan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* popup pengaturan pembayaran */}
      {modal === 'bayar' && (
        <div className="km-overlay">
          <form className="km-modal km-modal-bayar" onSubmit={simpanBayar}>
            <h2 className="km-modal-judul">Pengaturan Pembayaran</h2>
            <p className="km-modal-sub km-modal-sub-bayar">
              Dipakai penerima saat membayar makanan berbayar dari {namaMitra}. Cukup diisi sekali,
              berlaku untuk semua makanan Anda.
            </p>

            <div className="km-form-grid">
              <div className="km-penuh">
                <div className="km-sub-judul">Nomor Virtual Account</div>
                <div className="km-sub-teks">
                  Kosongkan bank yang tidak Anda punya. Hanya angka.
                </div>
              </div>

              {BANKS.map((bank) => (
                <div key={bank}>
                  <label className="km-label">{bank}</label>
                  <input
                    className="km-input"
                    inputMode="numeric"
                    value={vaForm[bank]}
                    onChange={(e) => ubahVA(bank, e.target.value)}
                    placeholder={`Nomor VA ${bank}`}
                  />
                </div>
              ))}

              <div className="km-penuh km-qris-header">
                <div className="km-sub-judul">Gambar QRIS</div>
                <div className="km-sub-teks">
                  Upload gambar QRIS merchant Anda (maks 2MB).
                </div>
              </div>

              <div className="km-penuh">
                <input
                  key={qrisInputKey}
                  className="km-input"
                  type="file"
                  accept="image/*"
                  onChange={pilihQris}
                />
                {qris && (
                  <div className="km-qris-preview">
                    <img
                      src={qris}
                      alt="Preview QRIS"
                      className="km-qris-gambar"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setQris(null);
                        setQrisInputKey((k) => k + 1);
                      }}
                      className="km-btn km-btn-outline km-btn-hapus-qris"
                    >
                      Hapus QRIS
                    </button>
                  </div>
                )}
              </div>
            </div>

            {errorBayar && (
              <p className="km-error">{errorBayar}</p>
            )}

            <div className="km-modal-aksi">
              <button type="button" onClick={tutupModal} className="km-btn-batal">
                Batal
              </button>
              <button type="submit" className="km-btn km-btn-simpan">
                Simpan Pengaturan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* popup konfirmasi hapus */}
      {modal === 'hapus' && itemHapus && (
        <div className="km-overlay">
          <div className="km-modal km-modal-hapus">
            <div className="km-hapus-ikon">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke={colors.primary}
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 6h18" />
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                <path d="M10 11v6M14 11v6" />
              </svg>
            </div>
            <h2 className="km-hapus-judul">Hapus Makanan Ini?</h2>
            <p className="km-hapus-teks">
              Apakah Anda yakin ingin menghapus "
              <span className="km-hapus-nama">{itemHapus.makanan}</span>"? Item akan dihapus dari
              katalog makanan.
            </p>
            <div className="km-hapus-aksi">
              <button type="button" onClick={tutupModal} className="km-btn-batal">
                Batal
              </button>
              <button
                type="button"
                onClick={konfirmasiHapus}
                className="km-btn-konfirmasi"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}