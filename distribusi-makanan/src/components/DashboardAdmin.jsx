import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./AdminDashboard.css";
import AdminProfile from "./AdminProfile";

const API_ADMIN_DASHBOARD = "http://localhost:3000/api/admin/dashboard";

const normalisasi = (nilai) => String(nilai ?? "").trim().toLowerCase();

const bacaTanggal = (item) => {
  const nilai =
    item.waktuKlaim || item.waktu_klaim || item.tanggalKlaim || item.tanggal || item.createdAt;

  if (!nilai) return null;

  // MySQL mengirim DATETIME dengan format "YYYY-MM-DD HH:mm:ss".
  // Ubah spasi menjadi T agar dibaca sebagai waktu lokal browser.
  const tanggal = new Date(
    nilai instanceof Date ? nilai : String(nilai).replace(" ", "T")
  );

  return Number.isNaN(tanggal.getTime()) ? null : tanggal;
};

const formatTanggalKunci = (tanggal) => {
  const tahun = tanggal.getFullYear();
  const bulan = String(tanggal.getMonth() + 1).padStart(2, "0");
  const hari = String(tanggal.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${hari}`;
};

// Kelas warna status aktivitas (kuning, hijau, merah)
const kelasStatus = (status) => {
  const nilai = normalisasi(status);

  if (nilai.includes("selesai")) return "status-selesai";
  if (nilai.includes("tolak")) return "status-ditolak";

  return "status-menunggu";
};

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

function LogoBanner() {
  return (
    <svg viewBox="0 0 100 100" fill="none" aria-label="Logo Surplus">
      <circle cx="50" cy="50" r="49" fill="#FFFFFF" />
      <path
        d="M18 32 C27 42 35 22 49 28 C39 37 46 46 58 52 C73 60 67 77 49 84 C57 69 42 63 32 57 C23 52 27 43 18 32Z"
        fill="#16171B"
      />
      <path
        d="M65 19 C78 29 83 43 77 57 C72 49 64 42 66 34 C67 28 69 24 65 19Z"
        fill="#16171B"
      />
      <path
        d="M12 24 C18 14 28 8 39 6 C31 13 29 21 32 29 C24 25 18 25 12 24Z"
        fill="#16171B"
      />
    </svg>
  );
}

// Tudung saji untuk Total Makanan Surplus
function IkonMakanan() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="5.5" r="1.2" />
      <path d="M12 7v2.2" />
      <path d="M4.5 17a7.5 7.5 0 0 1 15 0z" />
      <path d="M3 20h18" />
    </svg>
  );
}

// Toko untuk Total Mitra
function IkonMitra() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 9l1.6-5h14.8L21 9" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M5 12.5V20h14v-7.5" />
      <path d="M10 20v-4.5h4V20" />
    </svg>
  );
}

// Orang banyak untuk Total Penerima Manfaat
function IkonPenerima() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

/* ---------- Komponen ---------- */

function DashboardAdmin() {
  const location = useLocation();

  // Semua statistik dan aktivitas dashboard sekarang berasal dari API MySQL.
  const [dataDashboard, setDataDashboard] = useState({
    totalMakanan: 0,
    totalMitra: 0,
    totalPenerima: 0,
    aktivitas: [],
    grafik: [],
  });

  const menu = [
    { label: "Beranda", to: "/admin" },
    { label: "Data Pengguna", to: "/admin/pengguna" },
    { label: "Data Makanan", to: "/admin/makanan" },
    { label: "Laporan", to: "/admin/laporan" },
  ];

  // Memuat dan memperbarui ringkasan langsung dari database melalui backend.
  useEffect(() => {
    let masihAktif = true;

    const muatData = async () => {
      try {
        const response = await fetch(API_ADMIN_DASHBOARD);
        const hasil = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(hasil.message || "Gagal mengambil data dashboard admin");
        }

        if (!masihAktif) return;

        setDataDashboard({
          totalMakanan: Number(hasil.totalMakanan || 0),
          totalMitra: Number(hasil.totalMitra || 0),
          totalPenerima: Number(hasil.totalPenerima || 0),
          aktivitas: Array.isArray(hasil.aktivitas) ? hasil.aktivitas : [],
          grafik: Array.isArray(hasil.grafik) ? hasil.grafik : [],
        });
      } catch (error) {
        console.error("Gagal memuat Dashboard Admin dari MySQL:", error);
      }
    };

    muatData();

    // Memuat ulang data ketika halaman lain mengubah makanan atau klaim.
    window.addEventListener("surplus-food-updated", muatData);
    window.addEventListener("surplus-claims-updated", muatData);
    window.addEventListener("surplus-dashboard-updated", muatData);

    return () => {
      masihAktif = false;
      window.removeEventListener("surplus-food-updated", muatData);
      window.removeEventListener("surplus-claims-updated", muatData);
      window.removeEventListener("surplus-dashboard-updated", muatData);
    };
  }, []);

  const totalMakanan = dataDashboard.totalMakanan;
  const totalMitra = dataDashboard.totalMitra;
  const totalPenerima = dataDashboard.totalPenerima;

  // Aktivitas terbaru dari lima klaim terakhir di database.
  const aktivitas = useMemo(() => {
    return dataDashboard.aktivitas
      .map((item, index) => ({
        no: index + 1,
        mitra: item.mitra || item.restoran || item.nama_usaha || "-",
        penerima: item.penerima || item.nama || item.nama_penerima || "-",
        makanan: item.makanan || item.namaMakanan || item.nama_makanan || "-",
        status: item.status || item.statusPembayaran || "Menunggu Konfirmasi",
        tanggal: bacaTanggal(item),
        index,
        id: item.id ?? `klaim-${index}`,
      }))
      .sort((a, b) => {
        if (a.tanggal && b.tanggal) {
          return b.tanggal.getTime() - a.tanggal.getTime();
        }
        if (a.tanggal) return -1;
        if (b.tanggal) return 1;
        return b.index - a.index;
      })
      .slice(0, 5)
      .map((item, index) => ({ ...item, no: index + 1 }));
  }, [dataDashboard.aktivitas]);

  // Grafik klaim per hari selama tujuh hari terakhir, dari rekap SQL.
  const dataGrafik = useMemo(() => {
    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);

    const jumlahPerTanggal = new Map(
      dataDashboard.grafik.map((item) => [
        String(item.tanggal).slice(0, 10),
        Number(item.jumlah || 0),
      ])
    );

    const daftarHari = [];

    for (let mundur = 6; mundur >= 0; mundur--) {
      const tanggal = new Date(hariIni);
      tanggal.setDate(hariIni.getDate() - mundur);

      daftarHari.push({
        tanggal,
        label: tanggal.toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
        }),
        jumlah: jumlahPerTanggal.get(formatTanggalKunci(tanggal)) || 0,
      });
    }

    return daftarHari;
  }, [dataDashboard.grafik]);

  // Skala sumbu Y: kelipatan 4 supaya 5 garis bantu selalu bilangan bulat
  const batasAtas = useMemo(() => {
    const maksimum = Math.max(0, ...dataGrafik.map((item) => item.jumlah));
    return Math.max(4, Math.ceil(maksimum / 4) * 4);
  }, [dataGrafik]);

  const tandaY = [4, 3, 2, 1, 0].map((bagian) => (batasAtas * bagian) / 4);

  const totalKlaimMingguIni = dataGrafik.reduce(
    (total, item) => total + item.jumlah,
    0
  );

  return (
    <div className="admin-dashboard">
      <header className="admin-navbar">
        <Link to="/admin" className="admin-brand">
          <div className="admin-brand-icon">
            <LogoSurplus />
          </div>
          <span>Surplus</span>
        </Link>

        <nav className="admin-nav-menu">
          {menu.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`admin-nav-link ${
                location.pathname === item.to ? "active" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}

          <AdminProfile />
        </nav>
      </header>

      <main className="admin-main">
        <section className="admin-welcome">
          <div className="admin-welcome-heading">
            <div className="admin-banner-logo">
              <LogoBanner />
            </div>
            <div>
              <h1>Selamat Datang, Admin!!</h1>
              <p>Pantau dan kelola distribusi makanan berlebih dengan mudah.</p>
            </div>
          </div>

          <div className="admin-stats">
            <div className="admin-stat-card">
              <div className="stat-icon food-stat-icon">
                <IkonMakanan />
              </div>
              <div>
                <p>Total Makanan Surplus</p>
                <h2>{totalMakanan.toLocaleString("id-ID")}</h2>
              </div>
            </div>

            <div className="admin-stat-card">
              <div className="stat-icon partner-stat-icon">
                <IkonMitra />
              </div>
              <div>
                <p>Total Mitra</p>
                <h2>{totalMitra.toLocaleString("id-ID")}</h2>
              </div>
            </div>

            <div className="admin-stat-card">
              <div className="stat-icon receiver-stat-icon">
                <IkonPenerima />
              </div>
              <div>
                <p>Total Penerima Manfaat</p>
                <h2>{totalPenerima.toLocaleString("id-ID")}</h2>
              </div>
            </div>
          </div>
        </section>

        <section className="admin-dashboard-grid">
          <div className="admin-panel chart-panel">
            <h2>Grafik Distribusi Makanan</h2>
            <p className="chart-subtitle">
              Jumlah klaim per hari, 7 hari terakhir ({totalKlaimMingguIni}{" "}
              klaim)
            </p>

            <div className="chart-area">
              <div className="chart-yaxis" aria-hidden="true">
                {tandaY.map((nilai) => (
                  <span key={nilai}>{nilai}</span>
                ))}
              </div>

              <div className="chart-plot">
                <div className="chart-grid" aria-hidden="true">
                  {tandaY.map((nilai) => (
                    <i key={nilai} />
                  ))}
                </div>

                <div className="chart-cols">
                  {dataGrafik.map((item) => {
                    const tinggi = (item.jumlah / batasAtas) * 100;

                    return (
                      <div
                        key={item.label}
                        className="chart-col"
                        title={`${item.label}: ${item.jumlah} klaim`}
                      >
                        {item.jumlah > 0 && (
                          <span
                            className="chart-value"
                            style={{ bottom: `calc(${tinggi}% + 4px)` }}
                          >
                            {item.jumlah}
                          </span>
                        )}
                        <div
                          className="chart-bar-fill"
                          style={{ height: `${tinggi}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="chart-xaxis">
                {dataGrafik.map((item) => (
                  <span key={item.label}>{item.label}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="admin-panel activity-panel">
            <h2>Aktivitas Terbaru</h2>
            <div className="activity-table-wrapper">
              <table className="activity-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Mitra</th>
                    <th>Penerima</th>
                    <th>Jenis Makanan</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {aktivitas.length > 0 ? (
                    aktivitas.map((item) => (
                      <tr key={item.id}>
                        <td>{item.no}</td>
                        <td>{item.mitra}</td>
                        <td>{item.penerima}</td>
                        <td>{item.makanan}</td>
                        <td className={kelasStatus(item.status)}>
                          {item.status}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5">Belum ada aktivitas distribusi.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <footer className="admin-footer">
        © 2026 Surplus - Platform Distribusi Makanan Berlebih.
      </footer>
    </div>
  );
}

export default DashboardAdmin;
