import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./DataPenggunaAdmin.css"; // latar, font, dan navbar bersama
import "./LaporanAdmin.css";
import AdminProfile from "./AdminProfile";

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

// Dokumen putih dengan tanda panah untuk banner Laporan
function IkonLaporan() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 2.5h8l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4A1.5 1.5 0 0 1 6.5 2.5z"
        fill="currentColor"
      />
      <path
        d="M9 14h6m-2.6-2.6L15 14l-2.6 2.6"
        stroke="#B71920"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Kotak putih bertanda X untuk tombol Excel
function IkonExcel() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" fill="currentColor" />
      <path
        d="m8.5 8.5 7 7m0-7-7 7"
        stroke="#1F7A45"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Dokumen merah untuk tombol PDF
function IkonPDF() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 2.5h8l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4A1.5 1.5 0 0 1 6.5 2.5z"
        fill="currentColor"
      />
      <path
        d="M8.5 13.5h7M8.5 17h5"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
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

/* ---------- Data dari API MySQL ---------- */

const API_LAPORAN = "http://localhost:3000/api/admin/laporan";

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
    return String(harga);
  }

  return `Rp ${Number(harga).toLocaleString("id-ID")}`;
};

function normalisasiLaporan(data) {
  if (!Array.isArray(data)) return [];

  return data.map((item, index) => {
    const tersedia = Number(
      item.jumlahTersedia ?? item.jumlah_tersedia ?? item.ketersediaanJumlah ?? 0
    );

    return {
      id: item.id ?? `laporan-${index}`,
      penerima: item.penerima || item.namaPenerima || item.nama_penerima || item.nama || "-",
      namaMitra: item.namaMitra || item.nama_usaha || item.restoran || item.namaRestoran || "-",
      makanan: item.makanan || item.namaMakanan || item.nama_makanan || "-",
      harga: formatHarga(item.harga),
      jumlah: Number(item.jumlah ?? 0),
      ketersediaan: `${Number.isFinite(tersedia) ? tersedia : 0} porsi`,
      alamat: item.alamat || item.lokasiMakanan || item.lokasi_makanan || "-",
    };
  });
}

/* ---------- Komponen ---------- */

function LaporanAdmin() {
  const [laporan, setLaporan] = useState([]);
  const [pencarian, setPencarian] = useState("");
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState("");

  const location = useLocation();

  // Mengambil laporan langsung dari MySQL melalui Backend API.
  // Event lokal hanya memicu pengambilan ulang dari database, bukan membaca localStorage.
  useEffect(() => {
    let masihAktif = true;

    const muatLaporan = async () => {
      try {
        setGalat("");
        setMemuat(true);

        const response = await fetch(API_LAPORAN);
        const hasil = await response.json();

        if (!response.ok) {
          throw new Error(hasil.message || "Gagal mengambil data laporan dari database.");
        }

        const daftar = Array.isArray(hasil)
          ? hasil
          : Array.isArray(hasil.data)
            ? hasil.data
            : [];

        if (masihAktif) setLaporan(normalisasiLaporan(daftar));
      } catch (error) {
        console.error("Gagal mengambil laporan Admin:", error);
        if (masihAktif) {
          setLaporan([]);
          setGalat(error.message || "Gagal mengambil data laporan dari database.");
        }
      } finally {
        if (masihAktif) setMemuat(false);
      }
    };

    muatLaporan();
    window.addEventListener("storage", muatLaporan);
    window.addEventListener("surplus-claims-updated", muatLaporan);
    window.addEventListener("surplus-food-updated", muatLaporan);
    window.addEventListener("surplus-makanan-updated", muatLaporan);

    return () => {
      masihAktif = false;
      window.removeEventListener("storage", muatLaporan);
      window.removeEventListener("surplus-claims-updated", muatLaporan);
      window.removeEventListener("surplus-food-updated", muatLaporan);
      window.removeEventListener("surplus-makanan-updated", muatLaporan);
    };
  }, []);

  // Pencarian berdasarkan semua kolom
  const dataTersaring = useMemo(() => {
    const kata = pencarian.toLowerCase().trim();

    if (!kata) return laporan;

    return laporan.filter((item) =>
      [
        item.penerima,
        item.namaMitra,
        item.makanan,
        item.harga,
        String(item.jumlah),
        item.ketersediaan,
        item.alamat,
      ].some((nilai) => String(nilai).toLowerCase().includes(kata))
    );
  }, [laporan, pencarian]);

  // Ekspor laporan ke CSV yang dapat dibuka di Excel
  const unduhCSV = () => {
    if (dataTersaring.length === 0) {
      alert("Tidak ada data laporan untuk diunduh.");
      return;
    }

    const header = [
      "Nama Penerima",
      "Nama Mitra",
      "Nama Makanan",
      "Harga",
      "Jumlah Diklaim",
      "Ketersediaan Mitra",
      "Alamat",
    ];

    const rows = dataTersaring.map((item) => [
      item.penerima,
      item.namaMitra,
      item.makanan,
      item.harga,
      item.jumlah,
      item.ketersediaan,
      item.alamat,
    ]);

    const csv = [header, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "laporan-distribusi-makanan.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  // Cetak atau simpan laporan sebagai PDF melalui browser
  const unduhPDF = () => {
    if (dataTersaring.length === 0) {
      alert("Tidak ada data laporan untuk dicetak.");
      return;
    }

    window.print();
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

        <nav className="laporan-nav" aria-label="Navigasi admin">
          {menu.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={location.pathname === item.to ? "active" : ""}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <AdminProfile />
      </header>

      <main className="laporan-main">
        <section className="laporan-heading">
          <div className="laporan-heading-icon" aria-hidden="true">
            <IkonLaporan />
          </div>

          <div className="laporan-heading-copy">
            <h1>Laporan &amp; Ekspor Rekapitulasi</h1>
            <p>Lihat dan unduh rekapitulasi penyaluran makanan</p>
          </div>

          <div className="laporan-export-actions">
            <button
              type="button"
              className="laporan-export excel"
              onClick={unduhCSV}
            >
              <span className="laporan-export-icon">
                <IkonExcel />
              </span>
              Unduh Excel
            </button>

            <button
              type="button"
              className="laporan-export pdf"
              onClick={unduhPDF}
            >
              <span className="laporan-export-icon">
                <IkonPDF />
              </span>
              Unduh PDF
            </button>
          </div>
        </section>

        <div className="laporan-toolbar">
          <label className="laporan-search">
            <span className="laporan-search-icon" aria-hidden="true">
              <IkonCari />
            </span>

            <input
              type="search"
              placeholder="Cari laporan..."
              value={pencarian}
              onChange={(event) => setPencarian(event.target.value)}
              aria-label="Cari laporan"
            />
          </label>
        </div>

        <section
          className="laporan-table-panel"
          aria-label="Rekapitulasi penyaluran makanan"
        >
          <div className="laporan-table-scroll">
            <table className="laporan-table">
              <thead>
                <tr>
                  <th>Nama Penerima</th>
                  <th>Nama Mitra</th>
                  <th>Nama Makanan</th>
                  <th>Harga</th>
                  <th>Jumlah</th>
                  <th>Ketersediaan</th>
                  <th>Alamat</th>
                </tr>
              </thead>

              <tbody>
                {dataTersaring.length > 0 ? (
                  dataTersaring.map((item) => (
                    <tr key={item.id}>
                      <td>{item.penerima}</td>
                      <td>{item.namaMitra}</td>
                      <td>{item.makanan}</td>
                      <td>
                        {item.harga === "Gratis" ? (
                          <span className="laporan-badge">Gratis</span>
                        ) : (
                          item.harga
                        )}
                      </td>
                      <td>{item.jumlah}</td>
                      <td>{item.ketersediaan}</td>
                      <td>{item.alamat}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="laporan-empty">
                      {memuat
                        ? "Memuat data laporan..."
                        : galat
                          ? galat
                          : laporan.length === 0
                            ? "Belum ada data klaim makanan."
                            : "Data laporan tidak ditemukan."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="laporan-footer">
        © 2026 Surplus - Platform Distribusi Makanan Berlebih.
      </footer>
    </div>
  );
}

export default LaporanAdmin;