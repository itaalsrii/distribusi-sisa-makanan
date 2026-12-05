import React from 'react';
import './StatusMakanan.css';

export default function StatusMakanan({ daftarMakanan = [] }) {
  return (
    <section className="status-panel">
      <h2 className="panel-title">Status Makanan</h2>

      {daftarMakanan.length === 0 && <p className="status-empty">Belum ada makanan yang disalurkan.</p>}

      {daftarMakanan.map((item) => (
        <div className="status-item" key={item.id}>
          {item.foto ? (
            <img className="status-pic" src={item.foto} alt={item.nama} />
          ) : (
            <div className="status-pic">{String(item.nama || '?').charAt(0).toUpperCase()}</div>
          )}
          <div className="status-info">
            <strong>{item.nama}</strong>
            <span>{item.porsi} porsi</span>
          </div>
          <span className={`status-badge ${item.status}`}>
            {item.status === 'menunggu' ? 'Menunggu' : 'Disalurkan'}
          </span>
        </div>
      ))}
    </section>
  );
}