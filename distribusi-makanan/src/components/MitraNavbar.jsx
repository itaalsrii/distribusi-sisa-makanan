import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './MitraNavbar.css';

const KEY_KLAIM = 'surplus_klaim';
const STATUS_BARU = 'Menunggu Konfirmasi';

const menus = [
  { key: 'home', label: 'Beranda' },
  { key: 'makanan', label: 'Katalog Makanan Saya' },
  { key: 'pengajuan', label: 'Pengajuan Penerima' },
  { key: 'laporan', label: 'Laporan' }
];

const samaNama = (a, b) =>
  String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

// jumlah klaim milik mitra ini yang belum diproses
function hitungKlaimBaru(namaMitra) {
  try {
    const data = JSON.parse(localStorage.getItem(KEY_KLAIM) || '[]');
    if (!Array.isArray(data)) return 0;
    return data.filter((k) => samaNama(k.restoran, namaMitra) && k.status === STATUS_BARU).length;
  } catch {
    return 0;
  }
}

export default function MitraNavbar({ activePage, setActivePage, namaMitra }) {
  const navigate = useNavigate();
  const inisial = String(namaMitra || 'M').trim().charAt(0).toUpperCase();
  const [klaimBaru, setKlaimBaru] = useState(() => hitungKlaimBaru(namaMitra));

  // badge ikut berubah kalau ada klaim baru atau status klaim diubah
  useEffect(() => {
    const muat = () => setKlaimBaru(hitungKlaimBaru(namaMitra));
    muat();
    window.addEventListener('storage', muat);
    window.addEventListener('surplus-claims-updated', muat);
    return () => {
      window.removeEventListener('storage', muat);
      window.removeEventListener('surplus-claims-updated', muat);
    };
  }, [namaMitra]);

  const handleLogout = () => {
    localStorage.removeItem('surplus_session');
    navigate('/login', { replace: true });
  };

  return (
    <nav className="mitra-navbar">
      <div className="mitra-brand">
        <div className="mitra-logo">
          <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path d="M22 6c-3 3-3 6 0 9s3 6 0 9" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <path d="M32 4c-3 3-3 6 0 9s3 6 0 9" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <path d="M42 6c-3 3-3 6 0 9s3 6 0 9" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <circle cx="32" cy="29" r="3" fill="#fff" />
            <path d="M13 46a19 19 0 0 1 38 0Z" fill="#fff" />
            <rect x="8" y="49" width="48" height="5" rx="2.5" fill="#fff" />
          </svg>
        </div>
        <span className="mitra-brand-name">Surplus</span>
      </div>

      <div className="mitra-menu">
        {menus.map((menu) => (
          <button
            key={menu.key}
            type="button"
            className={`mitra-menu-btn ${activePage === menu.key ? 'active' : ''}`}
            onClick={() => setActivePage(menu.key)}
          >
            {menu.label}
            {menu.key === 'pengajuan' && klaimBaru > 0 && (
              <span className="mitra-badge" aria-label={`${klaimBaru} pengajuan baru`}>
                {klaimBaru > 99 ? '99+' : klaimBaru}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mitra-user">
        <div className="mitra-avatar">{inisial}</div>
        <span className="mitra-name">{namaMitra}</span>
        <button type="button" className="mitra-logout" onClick={handleLogout}>
          Keluar
        </button>
      </div>
    </nav>
  );
}