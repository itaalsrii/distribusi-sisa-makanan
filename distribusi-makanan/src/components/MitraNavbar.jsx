import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgePengajuan } from './PengajuanPenerima';
import './MitraNavbar.css';

const menus = [
  { key: 'home', label: 'Beranda' },
  { key: 'makanan', label: 'Katalog Makanan Saya' },
  { key: 'pengajuan', label: 'Pengajuan Penerima' },
  { key: 'laporan', label: 'Laporan' }
];

export default function MitraNavbar({ activePage, setActivePage, namaMitra }) {
  const navigate = useNavigate();
  const inisial = String(namaMitra || 'M').trim().charAt(0).toUpperCase();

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
            {/* Angka dibaca dari database lewat API, hilang sendiri kalau semua pengajuan sudah ditangani */}
            {menu.key === 'pengajuan' && (
              <BadgePengajuan namaMitra={namaMitra} className="mitra-badge" />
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