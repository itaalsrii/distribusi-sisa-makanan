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

const API_MAKANAN = 'http://localhost:3000/api/makanan';

// baca data Mitra yang lagi login (disimpan oleh Login.jsx)
function bacaSession() {
  try {
    return JSON.parse(localStorage.getItem('surplus_session') || 'null');
  } catch {
    return null;
  }
}

// baca array dari localStorage, aman dari error
function bacaList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

const samaNama = (a, b) =>
  String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

const totalPorsi = (daftarKlaim) =>
  daftarKlaim.reduce((total, k) => total + Number(k.jumlah || 0), 0);

export default function DashboardMitra() {
  const [session] = useState(bacaSession);
  const [activePage, setActivePage] = useState('home');
  const [makananMitra, setMakananMitra] = useState([]);

  const namaMitra = session?.namaUsaha || session?.nama;

  // ambil makanan dari database tiap kali Beranda dibuka
  useEffect(() => {
    if (!namaMitra || activePage !== 'home') return;

    fetch(`${API_MAKANAN}?nama_usaha=${encodeURIComponent(namaMitra)}`)
      .then((res) => {
        if (!res.ok) throw new Error('Gagal ambil data makanan');
        return res.json();
      })
      .then((rows) => {
        // urutan dibalik jadi lama -> baru, sesuai hitungan di bawah
        setMakananMitra(
          [...rows].reverse().map((row) => ({
            id: row.id,
            makanan: row.nama_makanan,
            gambar: row.gambar
          }))
        );
      })
      .catch((err) => console.error(err));
  }, [namaMitra, activePage]);

  // belum login atau bukan Mitra -> balik ke halaman login
  if (!session || session.role !== 'mitra') {
    return <Navigate to="/login" replace />;
  }

  // klaim penerima masih dari localStorage
  const klaimMitra = bacaList('surplus_klaim').filter((k) => samaNama(k.restoran, namaMitra));

  // klaim yang ditolak nggak dihitung
  const klaimAktif = klaimMitra.filter((k) => k.status !== 'Ditolak');
  const klaimSelesai = klaimAktif.filter((k) => k.status === 'Selesai');
  const klaimBerjalan = klaimAktif.filter((k) => k.status !== 'Selesai');

  const totalPendapatan = klaimSelesai.reduce(
    (total, k) => total + Number(k.harga || 0) * Number(k.jumlah || 1),
    0
  );

  const daftarMakanan = [];
  [...makananMitra].reverse().forEach((m) => {
    const klaimMakanan = klaimAktif.filter((k) => k.idMakanan === m.id);
    const porsiSelesai = totalPorsi(klaimMakanan.filter((k) => k.status === 'Selesai'));
    const porsiBerjalan = totalPorsi(klaimMakanan.filter((k) => k.status !== 'Selesai'));

    if (porsiBerjalan > 0) {
      daftarMakanan.push({
        id: `${m.id}-berjalan`,
        nama: m.makanan,
        porsi: porsiBerjalan,
        status: 'menunggu',
        foto: m.gambar || null
      });
    }
    if (porsiSelesai > 0) {
      daftarMakanan.push({
        id: `${m.id}-selesai`,
        nama: m.makanan,
        porsi: porsiSelesai,
        status: 'disalurkan',
        foto: m.gambar || null
      });
    }
  });
  const daftarMakananTampil = daftarMakanan.slice(0, 6); // biar panel nggak kepanjangan

  const stats = [
    { icon: 'package', label: 'Makanan Dibagikan', value: `${makananMitra.length} Item`, color: '#94a3b8' },
    { icon: 'clock', label: 'Sedang Tersalurkan', value: `${klaimBerjalan.length} Item`, color: '#f59e0b' },
    { icon: 'checkCircle', label: 'Sudah Tersalurkan', value: `${klaimSelesai.length} Item`, color: '#22c55e' },
    {
      icon: 'dollar',
      label: 'Total Pendapatan',
      value: `Rp ${totalPendapatan.toLocaleString('id-ID')}`,
      color: '#22c55e'
    }
  ];

  return (
    <div className="dashboard-mitra">
      <MitraNavbar activePage={activePage} setActivePage={setActivePage} namaMitra={namaMitra} />

      <main className="dashboard-mitra-main">
        {activePage === 'home' && (
          <div className="dashboard-mitra-beranda">
            <WelcomeHero namaMitra={namaMitra} onBagikan={() => setActivePage('makanan')} />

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