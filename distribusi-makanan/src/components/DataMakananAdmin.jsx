import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./DataPenggunaAdmin.css"; // latar, font, dan navbar bersama
import "./DataMakananAdmin.css";
import AdminProfile from "./AdminProfile";

const MAKANAN_KEY = "surplus_makanan";
const KLAIM_KEY = "surplus_klaim";

/* ---------- Ikon ---------- */

function LogoSurplus() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-label="Logo Surplus">
      <path
        d="M17 7 C9 12 27 14 18 20 M29 7 C21 12 39 14 30 20 M23 4 C15 9 33 11 24 17"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M7 31 C9 22 16 19 24 19 C32 19 39 22 41 31 Z"
        fill="white"
      />
      <path
        d="M5 34 H43 M12 38 H36"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Tudung saji untuk banner Kelola Data Makanan
function IkonMakanan() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="5.8" r="1.3" fill="currentColor" />
      <path d="M12 7.2v1.8" />
      <path d="M4.5 17a7.5 7.5 0 0 1 15 0z" fill="currentColor" />
      <path d="M3 20.2h18" />
    </svg>
  );
}

function IkonCari() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 5 5" />
    </svg>
  );
}

function IkonEdit() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function IkonHapus() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6h18M9 6V4h6v2M6 6l1 15h10l1-15M10 10v7M14 10v7" />
    </svg>
  );
}

/* ---------- Data ---------- */

// Membaca data makanan dari localStorage
const bacaMakanan = () => {
  try {
    const data = JSON.parse(localStorage.getItem(MAKANAN_KEY) || "[]");

    if (!Array.isArray(data)) return [];

    return data.map((item, index) => {
      const jumlah = Number(item.porsi ?? item.jumlah ?? 0);

      return {
        ...item,
        id: item.id ?? `makanan-${index}`,
        nama: item.makanan || item.nama || "-",
        mitra:
          item.restoran ||
          item.namaMitra ||
          item.namaRestoran ||
          item.namaUsaha ||
          "-",
        harga: item.harga ?? "Gratis",
        jumlah,
        ketersediaan: `${jumlah} porsi`,
        alamat: item.alamat || "-",
      };
    });
  } catch (error) {
    console.error("Gagal membaca data makanan:", error);
    return [];
  }
};

// Membaca data klaim
const bacaKlaim = () => {
  try {
    const data = JSON.parse(localStorage.getItem(KLAIM_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Gagal membaca data klaim:", error);
    return [];
  }
};

// Format harga makanan
const formatHarga = (harga) => {
  if (
    harga === undefined ||
    harga === null ||
    String(harga).trim() === "" ||
    String(harga).toLowerCase() === "gratis" ||
    Number(harga) === 0
  ) {
    return "Gratis";
  }

  if (String(harga).toLowerCase().includes("rp")) {
    return harga;
  }

  return `Rp ${Number(harga).toLocaleString("id-ID")}`;
};

/* ---------- Komponen ---------- */

function DashboardMakanan() {
  const [makanan, setMakanan] = useState(() => bacaMakanan());
  const [klaim, setKlaim] = useState(() => bacaKlaim());
  const [pencarian, setPencarian] = useState("");
  const [pesan, setPesan] = useState("");

  // Kotak konfirmasi hapus dan form edit (menggantikan confirm/prompt/alert bawaan browser)
  const [hapusTarget, setHapusTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [formEdit, setFormEdit] = useState({
    nama: "",
    harga: "0",
    jumlah: "0",
    alamat: "",
  });
  const [galat, setGalat] = useState("");

  const location = useLocation();

  // Menghitung porsi dari klaim yang sudah selesai
  const hitungTersalurkan = (item) => {
    return klaim
      .filter(
        (data) =>
          String(data.idMakanan) === String(item.id) &&
          String(data.status).toLowerCase().trim() === "selesai"
      )
      .reduce((total, data) => total + Number(data.jumlah || 0), 0);
  };

  // Menyimpan perubahan data makanan
  const simpanMakanan = (daftar) => {
    localStorage.setItem(MAKANAN_KEY, JSON.stringify(daftar));
    setMakanan(bacaMakanan());
    window.dispatchEvent(new Event("surplus-food-updated"));
  };

  // Memperbarui data makanan dan klaim
  useEffect(() => {
    const muatMakanan = () => setMakanan(bacaMakanan());
    const muatKlaim = () => setKlaim(bacaKlaim());

    const muatSemua = () => {
      muatMakanan();
      muatKlaim();
    };

    window.addEventListener("storage", muatSemua);
    window.addEventListener("surplus-food-updated", muatMakanan);
    window.addEventListener("surplus-makanan-updated", muatMakanan);
    window.addEventListener("surplus-claims-updated", muatKlaim);

    return () => {
      window.removeEventListener("storage", muatSemua);
      window.removeEventListener("surplus-food-updated", muatMakanan);
      window.removeEventListener("surplus-makanan-updated", muatMakanan);
      window.removeEventListener("surplus-claims-updated", muatKlaim);
    };
  }, []);

  // Pencarian berdasarkan makanan, toko/restoran, harga, dan alamat
  const hasilPencarian = useMemo(() => {
    const keyword = pencarian.toLowerCase().trim();

    if (!keyword) return makanan;

    return makanan.filter((item) =>
      [
        item.nama,
        item.mitra,
        formatHarga(item.harga),
        String(item.jumlah),
        item.ketersediaan,
        String(hitungTersalurkan(item)),
        item.alamat,
      ].some((nilai) => String(nilai).toLowerCase().includes(keyword))
    );
  }, [makanan, klaim, pencarian]);

  // Tombol Esc menutup kotak konfirmasi hapus atau form edit
  useEffect(() => {
    if (!hapusTarget && !editTarget) return undefined;

    const tutupDenganEsc = (event) => {
      if (event.key === "Escape") {
        setHapusTarget(null);
        setEditTarget(null);
      }
    };

    window.addEventListener("keydown", tutupDenganEsc);

    return () => window.removeEventListener("keydown", tutupDenganEsc);
  }, [hapusTarget, editTarget]);

  // Klik tombol Hapus: tampilkan kotak konfirmasi sendiri
  // (bukan window.confirm yang menampilkan tulisan "localhost")
  const bukaHapus = (item) => {
    setHapusTarget(item);
  };

  // Dijalankan ketika admin menekan "Hapus" di kotak konfirmasi
  const konfirmasiHapus = () => {
    if (!hapusTarget) return;

    try {
      const daftarAsli = JSON.parse(
        localStorage.getItem(MAKANAN_KEY) || "[]"
      );

      const daftarBaru = daftarAsli.filter(
        (item, index) =>
          String(item.id ?? `makanan-${index}`) !== String(hapusTarget.id)
      );

      simpanMakanan(daftarBaru);
      setPesan("Data makanan berhasil dihapus.");
    } catch (error) {
      console.error("Gagal menghapus data makanan:", error);
      setPesan("Gagal menghapus data makanan.");
    }

    setHapusTarget(null);
  };

  // Klik tombol Edit: buka form edit sendiri (bukan window.prompt)
  const bukaEdit = (item) => {
    const hargaAwal =
      formatHarga(item.harga) === "Gratis"
        ? "0"
        : String(item.harga).replace(/\D/g, "");

    setEditTarget(item);
    setFormEdit({
      nama: item.nama === "-" ? "" : item.nama,
      harga: hargaAwal || "0",
      jumlah: String(item.jumlah),
      alamat: item.alamat === "-" ? "" : item.alamat,
    });
    setGalat("");
    setPesan("");
  };

  // Menyimpan perubahan data makanan yang disediakan Mitra
  const simpanEdit = (event) => {
    event.preventDefault();

    const nama = formEdit.nama.trim();
    const alamat = formEdit.alamat.trim();
    const harga = Number(formEdit.harga);
    const jumlah = Number(formEdit.jumlah);

    if (!nama || !alamat) {
      setGalat("Nama makanan dan alamat wajib diisi.");
      return;
    }

    if (
      String(formEdit.harga).trim() === "" ||
      !Number.isFinite(harga) ||
      harga < 0
    ) {
      setGalat("Harga harus berupa angka 0 atau lebih (isi 0 jika gratis).");
      return;
    }

    if (
      String(formEdit.jumlah).trim() === "" ||
      !Number.isFinite(jumlah) ||
      jumlah < 0
    ) {
      setGalat("Jumlah makanan harus berupa angka 0 atau lebih.");
      return;
    }

    const daftarAsli = JSON.parse(localStorage.getItem(MAKANAN_KEY) || "[]");

    const indexMakanan = daftarAsli.findIndex(
      (data, index) =>
        String(data.id ?? `makanan-${index}`) === String(editTarget.id)
    );

    if (indexMakanan === -1) {
      setGalat("Data makanan tidak ditemukan.");
      setMakanan(bacaMakanan());
      return;
    }

    const dataLama = daftarAsli[indexMakanan];

    daftarAsli[indexMakanan] = {
      ...dataLama,
      makanan: nama,
      nama,
      harga,
      porsi: jumlah,
      jumlah,
      alamat,
    };

    simpanMakanan(daftarAsli);
    setEditTarget(null);
    setPesan("Data makanan berhasil diperbarui.");
  };

  const menu = [
    { label: "Beranda", to: "/admin" },
    { label: "Data Pengguna", to: "/admin/pengguna" },
    { label: "Data Makanan", to: "/admin/makanan" },
    { label: "Laporan", to: "/admin/laporan" },
  ];

  return (
    <div className="users-page">
      <header className="users-navbar">
        <Link to="/admin" className="users-brand">
          <div className="users-brand-icon">
            <LogoSurplus />
          </div>
          <span>Surplus</span>
        </Link>

        <nav className="makanan-nav" aria-label="Navigasi admin">
          {menu.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`makanan-nav-link ${
                location.pathname === item.to ? "active" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <AdminProfile />
      </header>

      <main className="makanan-main">
        <section className="makanan-titlebar">
          <div className="makanan-title-icon" aria-hidden="true">
            <IkonMakanan />
          </div>

          <div>
            <h1>Kelola Data Makanan</h1>
            <p>Kelola data makanan yang dibagikan Mitra</p>
          </div>
        </section>

        <div className="makanan-toolbar">
          <label className="makanan-search">
            <span className="makanan-search-icon" aria-hidden="true">
              <IkonCari />
            </span>

            <input
              type="search"
              placeholder="Cari makanan, toko, atau restoran..."
              value={pencarian}
              onChange={(event) => setPencarian(event.target.value)}
              aria-label="Cari data makanan"
            />
          </label>
        </div>

        {pesan && (
          <p className="makanan-message" role="status">
            {pesan}
          </p>
        )}

        <section
          className="makanan-table-panel"
          aria-label="Tabel data makanan"
        >
          <div className="makanan-table-scroll">
            <table className="makanan-table">
              <thead>
                <tr>
                  <th>Nama Makanan</th>
                  <th>Nama Toko/Restoran/Usaha</th>
                  <th>Harga</th>
                  <th>Tersalurkan</th>
                  <th>Ketersediaan</th>
                  <th>Alamat</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {hasilPencarian.length > 0 ? (
                  hasilPencarian.map((item) => {
                    const harga = formatHarga(item.harga);
                    const gratis = harga === "Gratis";

                    return (
                      <tr key={item.id}>
                        <td>{item.nama}</td>
                        <td>{item.mitra}</td>

                        <td>
                          <span
                            className={`makanan-badge ${
                              gratis ? "gratis" : "berbayar"
                            }`}
                          >
                            {harga}
                          </span>
                        </td>

                        <td>{hitungTersalurkan(item)} porsi</td>

                        {/* Tetap menampilkan jumlah awal dari Mitra */}
                        <td>{item.ketersediaan}</td>

                        <td>{item.alamat}</td>

                        <td>
                          <div className="makanan-actions">
                            <button
                              type="button"
                              className="makanan-action-btn edit"
                              onClick={() => bukaEdit(item)}
                              aria-label={`Edit ${item.nama}`}
                            >
                              <IkonEdit />
                              Edit
                            </button>

                            <button
                              type="button"
                              className="makanan-action-btn hapus"
                              onClick={() => bukaHapus(item)}
                              aria-label={`Hapus ${item.nama}`}
                            >
                              <IkonHapus />
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="7" className="makanan-empty">
                      {makanan.length === 0
                        ? "Belum ada data makanan dari Mitra."
                        : "Data makanan tidak ditemukan."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {editTarget && (
        <div className="users-modal-backdrop">
          <form className="users-modal" onSubmit={simpanEdit}>
            <h2>Edit Data Makanan</h2>
            <p className="makanan-form-sub">{editTarget.mitra}</p>

            <label>
              Nama makanan
              <input
                value={formEdit.nama}
                onChange={(e) =>
                  setFormEdit({ ...formEdit, nama: e.target.value })
                }
                required
              />
            </label>

            <label>
              Harga (isi 0 jika gratis)
              <input
                type="number"
                min="0"
                value={formEdit.harga}
                onChange={(e) =>
                  setFormEdit({ ...formEdit, harga: e.target.value })
                }
                required
              />
            </label>

            <label>
              Jumlah makanan yang disediakan Mitra (porsi)
              <input
                type="number"
                min="0"
                value={formEdit.jumlah}
                onChange={(e) =>
                  setFormEdit({ ...formEdit, jumlah: e.target.value })
                }
                required
              />
            </label>

            <label>
              Alamat
              <input
                value={formEdit.alamat}
                onChange={(e) =>
                  setFormEdit({ ...formEdit, alamat: e.target.value })
                }
                required
              />
            </label>

            {galat && (
              <p className="makanan-form-error" role="alert">
                {galat}
              </p>
            )}

            <div className="users-modal-actions">
              <button type="button" onClick={() => setEditTarget(null)}>
                Batal
              </button>
              <button type="submit">Simpan</button>
            </div>
          </form>
        </div>
      )}

      {hapusTarget && (
        <div
          className="users-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHapusTarget(null);
          }}
        >
          <div
            className="users-modal users-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="judul-hapus-makanan"
            aria-describedby="isi-hapus-makanan"
          >
            <div className="users-confirm-icon" aria-hidden="true">
              <IkonHapus />
            </div>

            <h2 id="judul-hapus-makanan">Hapus data makanan?</h2>

            <p id="isi-hapus-makanan">
              Apakah kamu yakin ingin menghapus{" "}
              <strong>{hapusTarget.nama}</strong>
              {hapusTarget.mitra !== "-" && (
                <> dari {hapusTarget.mitra}</>
              )}
              ?
            </p>

            <div className="users-modal-actions users-confirm-actions">
              <button type="button" onClick={() => setHapusTarget(null)}>
                Batal
              </button>
              <button
                type="button"
                className="danger"
                onClick={konfirmasiHapus}
                autoFocus
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="makanan-footer">
        © 2026 Surplus - Platform Distribusi Makanan Berlebih.
      </footer>
    </div>
  );
}

export default DashboardMakanan;