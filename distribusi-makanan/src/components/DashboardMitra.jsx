import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import MitraNavbar from './MitraNavbar';
import WelcomeHero from './WelcomeHero';
import StatCard from './StatCard';
import StatusMakanan from './StatusMakanan';
import PanduanKelayakan from './PanduanKelayakan';
import PengajuanPenerima from './PengajuanPenerima';
import KatalogMakanan from './KatalogMakanan';
import LaporanMitra from './LaporanMitra';
import './DashboardMitra.css';

const API_BASE = 'http://localhost:3000/api';
const API_MAKANAN = `${API_BASE}/makanan`;
const API_KLAIM_MITRA = `${API_BASE}/klaim/mitra`;

function bacaSession() {
  try {
    return JSON.parse(localStorage.getItem('surplus_session') || 'null');
  } catch {
    return null;
  }
}

const totalPorsi = (daftarKlaim) =>
  daftarKlaim.reduce((total, klaim) => total + Number(klaim.jumlah || 0), 0);

async function ambilJSON(url) {
  const response = await fetch(url);
  const hasil = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(hasil.message || `Permintaan gagal (HTTP ${response.status})`);
  }
  return hasil;
}

export default function DashboardMitra() {
  const [session] = useState(bacaSession);
  const [activePage, setActivePage] = useState('home');
  const [makananMitra, setMakananMitra] = useState([]);
  const [klaimMitra, setKlaimMitra] = useState([]);
  const [errorData, setErrorData] = useState('');

  const namaMitra = session?.namaUsaha || session?.nama_usaha || session?.nama;

  useEffect(() => {
    if (!namaMitra || activePage !== 'home') return undefined;

    let masihAktif = true;

    const muatRingkasan = async () => {
      setErrorData('');
      try {
        const parameter = `nama_usaha=${encodeURIComponent(namaMitra)}`;
        const [rowsMakanan, rowsKlaim] = await Promise.all([
          ambilJSON(`${API_MAKANAN}?${parameter}`),
          ambilJSON(`${API_KLAIM_MITRA}?${parameter}`),
        ]);

        if (!Array.isArray(rowsMakanan) || !Array.isArray(rowsKlaim)) {
          throw new Error('Format data dari server tidak sesuai.');
        }

        if (masihAktif) {
          setMakananMitra(
            [...rowsMakanan].reverse().map((row) => ({
              id: row.id,
              makanan: row.nama_makanan,
              gambar: row.gambar,
            }))
          );
          setKlaimMitra(rowsKlaim);
        }
      } catch (error) {
        console.error('Gagal memuat ringkasan Mitra:', error);
        if (masihAktif) setErrorData(error.message || 'Gagal memuat data Mitra.');
      }
    };

    muatRingkasan();

    return () => {
      masihAktif = false;
    };
  }, [namaMitra, activePage]);

  if (!session || session.role !== 'mitra') {
    return <Navigate to="/login" replace />;
  }

  const klaimAktif = klaimMitra.filter((klaim) => klaim.status !== 'Ditolak');
  const klaimSelesai = klaimAktif.filter((klaim) => klaim.status === 'Selesai');
  const klaimBerjalan = klaimAktif.filter((klaim) => klaim.status !== 'Selesai');

  const totalPendapatan = klaimSelesai.reduce(
    (total, klaim) =>
      total + Number(klaim.harga || 0) * Number(klaim.jumlah || 0),
    0
  );

  const daftarMakanan = [];
  [...makananMitra].reverse().forEach((makanan) => {
    const klaimUntukMakanan = klaimAktif.filter(
      (klaim) => String(klaim.idMakanan) === String(makanan.id)
    );
    const klaimMakananSelesai = klaimUntukMakanan.filter(
      (klaim) => klaim.status === 'Selesai'
    );
    const klaimMakananBerjalan = klaimUntukMakanan.filter(
      (klaim) => klaim.status !== 'Selesai'
    );
    const porsiSelesai = totalPorsi(klaimMakananSelesai);
    const porsiBerjalan = totalPorsi(klaimMakananBerjalan);

    if (porsiBerjalan > 0) {
      daftarMakanan.push({
        id: `${makanan.id}-berjalan`,
        nama: makanan.makanan,
        porsi: porsiBerjalan,
        status: 'menunggu',
        foto: makanan.gambar || null,
      });
    }

    if (porsiSelesai > 0) {
      daftarMakanan.push({
        id: `${makanan.id}-selesai`,
        nama: makanan.makanan,
        porsi: porsiSelesai,
        status: 'disalurkan',
        foto: makanan.gambar || null,
      });
    }
  });

  const daftarMakananTampil = daftarMakanan.slice(0, 6);

  const stats = [
    {
      icon: 'package',
      label: 'Makanan Dibagikan',
      value: `${makananMitra.length} Item`,
      color: '#94a3b8',
    },
    {
      icon: 'clock',
      label: 'Sedang Tersalurkan',
      value: `${klaimBerjalan.length} Item`,
      color: '#f59e0b',
    },
    {
      icon: 'checkCircle',
      label: 'Sudah Tersalurkan',
      value: `${klaimSelesai.length} Item`,
      color: '#22c55e',
    },
    {
      icon: 'dollar',
      label: 'Total Pendapatan',
      value: `Rp ${totalPendapatan.toLocaleString('id-ID')}`,
      color: '#22c55e',
    },
  ];

  return (
    <div className="dashboard-mitra">
      <MitraNavbar
        activePage={activePage}
        setActivePage={setActivePage}
        namaMitra={namaMitra}
      />

      <main className="dashboard-mitra-main">
        {activePage === 'home' && (
          <div className="dashboard-mitra-beranda">
            <WelcomeHero
              namaMitra={namaMitra}
              onBagikan={() => setActivePage('makanan')}
            />

            {errorData && (
              <p role="alert" style={{ color: '#f87171', marginBottom: 16 }}>
                {errorData}
              </p>
            )}

            <div className="dashboard-mitra-stats">
              {stats.map((item) => (
                <StatCard
                  key={item.label}
                  icon={item.icon}
                  label={item.label}
                  value={item.value}
                  color={item.color}
                />
              ))}
            </div>

            <div className="dashboard-mitra-panels">
              <StatusMakanan daftarMakanan={daftarMakananTampil} />
              <PanduanKelayakan />
            </div>
          </div>
        )}
        {activePage === 'makanan' && <KatalogMakanan namaMitra={namaMitra} />}
        {activePage === 'pengajuan' && <PengajuanPenerima namaMitra={namaMitra} />}
        {activePage === 'laporan' && <LaporanMitra namaMitra={namaMitra} />}
      </main>

      <footer className="dashboard-mitra-footer">
        © 2026 Surplus – Platform Distribusi Makanan Berlebih.
      </footer>
    </div>
  );
}
