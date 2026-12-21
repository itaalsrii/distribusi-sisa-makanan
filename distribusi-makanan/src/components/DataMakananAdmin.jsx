import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./DataPenggunaAdmin.css"; // latar, font, dan navbar bersama
import "./DataMakananAdmin.css";
import AdminProfile from "./AdminProfile";

const API_ADMIN_MAKANAN = "http://localhost:3000/api/admin/makanan";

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

// Normalisasi data makanan yang diterima dari API MySQL.
const normalisasiMakanan = (daftar) => {
  if (!Array.isArray(daftar)) return [];

  return daftar.map((item) => {
    const jumlah = Number(item.jumlah ?? item.porsi ?? 0);

    return {
      ...item,
      id: item.id,
      nama: item.nama || item.nama_makanan || item.makanan || "-",
      mitra:
        item.mitra ||
        item.nama_usaha ||
        item.restoran ||
        item.namaRestoran ||
        "-",
      harga: item.harga ?? 0,
      jumlah,
      tersalurkan: Number(item.tersalurkan ?? item.totalTersalurkan ?? 0),
      ketersediaan: `${jumlah} porsi`,
      alamat: item.alamat || item.lokasi || "-",
    };
  });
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
  const [makanan, setMakanan] = useState([]);
  const [memuat, setMemuat] = useState(true);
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

  // Mengambil makanan dan total porsi berstatus Selesai dari database MySQL.
  const muatMakanan = async (tampilkanError = true) => {
    try {
      const response = await fetch(API_ADMIN_MAKANAN);
      const hasil = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          hasil.message || "Gagal mengambil data makanan dari database."
        );
      }

      setMakanan(normalisasiMakanan(hasil));
      return true;
    } catch (error) {
      console.error("Gagal mengambil data makanan Admin:", error);
      if (tampilkanError) {
        setPesan(error.message || "Gagal mengambil data makanan dari database.");
      }
      return false;
    } finally {
      setMemuat(false);
    }
  };

  // Nilai tersalurkan dihitung oleh query database berdasarkan klaim berstatus Selesai.
  const hitungTersalurkan = (item) => Number(item.tersalurkan || 0);

  // Memuat ulang data ketika halaman dibuka atau data terkait berubah.
  useEffect(() => {
    const muatUlang = () => {
      void muatMakanan();
    };

    void muatMakanan();
    window.addEventListener("storage", muatUlang);
    window.addEventListener("surplus-food-updated", muatUlang);
    window.addEventListener("surplus-makanan-updated", muatUlang);
    window.addEventListener("surplus-claims-updated", muatUlang);

    return () => {
      window.removeEventListener("storage", muatUlang);
      window.removeEventListener("surplus-food-updated", muatUlang);
      window.removeEventListener("surplus-makanan-updated", muatUlang);
      window.removeEventListener("surplus-claims-updated", muatUlang);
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
  }, [makanan, pencarian]);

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

  // Dijalankan ketika admin menekan "Hapus" di kotak konfirmasi.
  // Penghapusan dilakukan melalui API agar perubahan tersimpan di MySQL.
  const konfirmasiHapus = async () => {
    if (!hapusTarget) return;

    try {
      const response = await fetch(
        `${API_ADMIN_MAKANAN}/${encodeURIComponent(hapusTarget.id)}`,
        { method: "DELETE" }
      );
      const hasil = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(hasil.message || "Gagal menghapus data makanan.");
      }

      const berhasilMuat = await muatMakanan(false);
      if (berhasilMuat) {
        setPesan("Data makanan berhasil dihapus.");
      }
    } catch (error) {
      console.error("Gagal menghapus data makanan:", error);
      setPesan(error.message || "Gagal menghapus data makanan.");
    } finally {
      setHapusTarget(null);
    }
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

  // Menyimpan perubahan data makanan melalui API MySQL.
  const simpanEdit = async (event) => {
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
      !Number.isInteger(jumlah) ||
      jumlah < 0
    ) {
      setGalat("Jumlah makanan harus berupa bilangan bulat 0 atau lebih.");
      return;
    }

    try {
      const response = await fetch(
        `${API_ADMIN_MAKANAN}/${encodeURIComponent(editTarget.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama_makanan: nama,
            harga,
            jumlah,
            lokasi: alamat,
          }),
        }
      );

      const hasil = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(hasil.message || "Gagal memperbarui data makanan.");
      }

      const berhasilMuat = await muatMakanan(false);
      if (!berhasilMuat) {
        throw new Error("Data tersimpan, tetapi daftar makanan gagal dimuat ulang.");
      }

      setEditTarget(null);
      setGalat("");
      setPesan("Data makanan berhasil diperbarui.");
      window.dispatchEvent(new Event("surplus-food-updated"));
    } catch (error) {
      console.error("Gagal memperbarui data makanan:", error);
      setGalat(error.message || "Gagal menyimpan perubahan data makanan.");
    }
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
                      {memuat
                        ? "Memuat data makanan..."
                        : makanan.length === 0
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